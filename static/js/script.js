document.addEventListener('DOMContentLoaded', () => {
    const price24kEl = document.getElementById('price-24k');
    const price22kEl = document.getElementById('price-22k');
    const change24kEl = document.getElementById('change-24k');
    const change22kEl = document.getElementById('change-22k');
    const daysSlider = document.getElementById('days-slider');
    const daysVal = document.getElementById('days-val');
    const predictBtn = document.getElementById('predict-btn');
    const btnLoader = document.getElementById('btn-loader');
    const btnText = document.querySelector('.btn-text');
    
    let chartInstance = null;
    let globalHistoryData = null;

    // Initialize formatting
    const formatCurrency = (val) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);
    
    // Update structural elements on slider move
    daysSlider.addEventListener('input', (e) => {
        daysVal.textContent = e.target.value;
    });

    // 1. Fetch History Data on Load
    fetch('/api/history')
        .then(res => res.json())
        .then(data => {
            globalHistoryData = data;
            
            // Update Metrics
            price24kEl.textContent = formatCurrency(data.latest_24k);
            price22kEl.textContent = formatCurrency(data.latest_22k);
            
            updateChangeIndicator(change24kEl, data.change_24k);
            updateChangeIndicator(change22kEl, data.change_22k);
            
            // Render Chart initially
            initChart(data);
        })
        .catch(err => console.error("Error fetching history:", err));

    function updateChangeIndicator(element, change) {
        const valSpan = element.querySelector('.val');
        const absVal = Math.abs(change).toFixed(0);
        valSpan.textContent = `+₹${absVal}`;
        if (change < 0) {
            element.classList.remove('positive');
            element.classList.add('negative');
            valSpan.textContent = `-₹${absVal}`;
        }
    }

    // 2. Build Chart
    function initChart(data) {
        const ctx = document.getElementById('goldChart').getContext('2d');
        
        const config = {
            type: 'line',
            data: {
                labels: data.dates,
                datasets: [
                    {
                        label: '24K Historical',
                        data: data.price_24k,
                        borderColor: '#FFD700',
                        backgroundColor: 'rgba(255, 215, 0, 0.1)',
                        borderWidth: 2,
                        tension: 0.4,
                        pointRadius: 0,
                        pointHoverRadius: 5
                    },
                    {
                        label: '22K Historical',
                        data: data.price_22k,
                        borderColor: '#C0C0C0',
                        backgroundColor: 'rgba(192, 192, 192, 0.1)',
                        borderWidth: 2,
                        tension: 0.4,
                        pointRadius: 0,
                        pointHoverRadius: 5
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: 'index',
                    intersect: false,
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        backgroundColor: 'rgba(0,0,0,0.8)',
                        titleColor: '#fff',
                        bodyColor: '#ccc',
                        borderColor: 'rgba(255,255,255,0.1)',
                        borderWidth: 1,
                        padding: 10,
                        displayColors: true,
                        usePointStyle: true,
                        callbacks: {
                            label: function(context) {
                                let label = context.dataset.label || '';
                                if (label) {
                                    label += ': ';
                                }
                                if (context.parsed.y !== null) {
                                    label += new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(context.parsed.y);
                                }
                                return label;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { color: 'rgba(255, 255, 255, 0.05)' },
                        ticks: { color: '#9CA3AF', maxTicksLimit: 10 }
                    },
                    y: {
                        grid: { color: 'rgba(255, 255, 255, 0.05)' },
                        ticks: {
                            color: '#9CA3AF',
                            callback: function(value) {
                                return '₹' + value;
                            }
                        }
                    }
                }
            }
        };

        if (chartInstance) {
            chartInstance.destroy();
        }
        chartInstance = new Chart(ctx, config);
    }

    // 3. Handle Prediction Request
    predictBtn.addEventListener('click', () => {
        const days = daysSlider.value;
        const oUrl = `/api/predict?days=${days}`;
        
        btnLoader.classList.remove('hidden');
        btnText.textContent = 'Training Random Forest...';
        predictBtn.disabled = true;

        fetch(oUrl)
            .then(res => res.json())
            .then(predData => {
                // Update chart with prediction
                updateChartWithPredictions(predData);
                // Update the datatable
                updateForecastTable(predData);
            })
            .catch(err => console.error(err))
            .finally(() => {
                btnLoader.classList.add('hidden');
                btnText.textContent = 'Generate Forecast';
                predictBtn.disabled = false;
            });
    });

    function updateChartWithPredictions(predData) {
        if (!chartInstance || !globalHistoryData) return;
        
        // Ensure seamless connection by injecting the last known historical point
        const lastHistDate = globalHistoryData.dates[globalHistoryData.dates.length - 1];
        const lastHist24k = globalHistoryData.price_24k[globalHistoryData.price_24k.length - 1];
        const lastHist22k = globalHistoryData.price_22k[globalHistoryData.price_22k.length - 1];

        // All Labels = History + Predicted
        const combinedLabels = [...globalHistoryData.dates, ...predData.dates];
        
        // Pad prediction arrays with nulls for history period (except for last point to connect lines)
        const padLen = globalHistoryData.dates.length - 1;
        const nulls = Array(padLen).fill(null);
        
        const alignPred24k = [...nulls, lastHist24k, ...predData.predicted_24k];
        const alignPred22k = [...nulls, lastHist22k, ...predData.predicted_22k];

        // Ensure History is padded to end as well so the arrays match lengths
        const histNulls = Array(predData.dates.length).fill(null);
        const alignHist24k = [...globalHistoryData.price_24k, ...histNulls];
        const alignHist22k = [...globalHistoryData.price_22k, ...histNulls];

        // Update datasets
        chartInstance.data.labels = combinedLabels;
        
        chartInstance.data.datasets = [
            {
                label: '24K Historical',
                data: alignHist24k,
                borderColor: '#FFD700',
                backgroundColor: 'rgba(255, 215, 0, 0.1)',
                borderWidth: 2,
                tension: 0.4,
                pointRadius: 0
            },
            {
                label: '24K Predicted',
                data: alignPred24k,
                borderColor: '#FFD700',
                borderDash: [5, 5],
                borderWidth: 2,
                tension: 0.4,
                pointRadius: 0
            },
            {
                label: '22K Historical',
                data: alignHist22k,
                borderColor: '#C0C0C0',
                backgroundColor: 'rgba(192, 192, 192, 0.1)',
                borderWidth: 2,
                tension: 0.4,
                pointRadius: 0
            },
            {
                label: '22K Predicted',
                data: alignPred22k,
                borderColor: '#C0C0C0',
                borderDash: [5, 5],
                borderWidth: 2,
                tension: 0.4,
                pointRadius: 0
            }
        ];
        
        chartInstance.update();
    }

    function updateForecastTable(predData) {
        const tablePanel = document.getElementById('forecast-table-panel');
        const tbody = document.getElementById('forecast-tbody');
        tbody.innerHTML = '';
        
        for (let i = 0; i < predData.dates.length; i++) {
            const tr = document.createElement('tr');
            
            const tdDate = document.createElement('td');
            tdDate.textContent = predData.dates[i];
            
            const td24k = document.createElement('td');
            td24k.textContent = formatCurrency(predData.predicted_24k[i]);
            td24k.style.color = '#FFD700';
            
            const td22k = document.createElement('td');
            td22k.textContent = formatCurrency(predData.predicted_22k[i]);
            td22k.style.color = '#C0C0C0';
            
            tr.appendChild(tdDate);
            tr.appendChild(td24k);
            tr.appendChild(td22k);
            tbody.appendChild(tr);
        }
        
        tablePanel.classList.remove('hidden');
    }
});
