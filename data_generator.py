import pandas as pd
import numpy as np
from datetime import datetime, timedelta

def generate_gold_data(days=365):
    np.random.seed(42)
    start_date = datetime.now() - timedelta(days=days)
    dates = [start_date + timedelta(days=i) for i in range(days)]
    
    # Base price for 24K gold (per gram in USD)
    base_price_24k = 75.0
    # Add some trend and noise
    trend = np.linspace(0, 10, days)
    noise = np.random.normal(0, 0.5, days).cumsum()
    
    prices_24k = base_price_24k + trend + noise
    # 22K is typically 91.6% of 24K
    prices_22k = prices_24k * 0.916
    
    df = pd.DataFrame({
        'Date': dates,
        'Price_24K': prices_24k,
        'Price_22K': prices_22k
    })
    
    # Format Date
    df['Date'] = df['Date'].dt.strftime('%Y-%m-%d')
    
    df.to_csv('gold_prices.csv', index=False)
    print(f"Generated {days} days of gold price data in gold_prices.csv")

if __name__ == "__main__":
    generate_gold_data()
