from flask import Flask, render_template, request, jsonify
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from datetime import datetime, timedelta
import os
import json

app = Flask(__name__)

# ──────────────────────────────────────────────
# Data Generation & Loading
# ──────────────────────────────────────────────
def generate_data():
    np.random.seed(42)
    days = 365
    start = datetime.now() - timedelta(days=days)
    dates = [start + timedelta(days=i) for i in range(days)]
    trend = np.linspace(0, 1000, days)
    noise = np.random.normal(0, 50, days).cumsum()
    p24 = 14000.0 + trend + noise
    p22 = p24 * 0.916
    df = pd.DataFrame({'Date': dates, 'Price_24K': p24, 'Price_22K': p22})
    df_csv = df.copy()
    df_csv['Date'] = df_csv['Date'].dt.strftime('%Y-%m-%d')
    df_csv.to_csv('gold_prices.csv', index=False)
    return df

def load_data():
    if not os.path.exists('gold_prices.csv'):
        return generate_data()
    df = pd.read_csv('gold_prices.csv', parse_dates=['Date'])
    return df.sort_values('Date')


# ──────────────────────────────────────────────
# Model Training & Prediction
# ──────────────────────────────────────────────
def build_model(prices, lags=5):
    X, y = [], []
    for i in range(lags, len(prices)):
        X.append(prices[i - lags:i][::-1])
        y.append(prices[i])
    model = RandomForestRegressor(n_estimators=100, random_state=42)
    model.fit(X, y)
    return model

def forecast(model, recent, days):
    preds = []
    window = list(recent)
    for _ in range(days):
        x = np.array(window[-5:][::-1]).reshape(1, -1)
        p = model.predict(x)[0]
        preds.append(round(float(p), 2))
        window.append(p)
    return preds


# ──────────────────────────────────────────────
# Routes
# ──────────────────────────────────────────────
@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/history')
def api_history():
    df = load_data()
    # Send last 90 days for the chart
    df_recent = df.tail(90)
    data = {
        'dates': df_recent['Date'].dt.strftime('%Y-%m-%d').tolist(),
        'price_24k': [round(float(v), 2) for v in df_recent['Price_24K']],
        'price_22k': [round(float(v), 2) for v in df_recent['Price_22K']],
        'latest_24k': round(float(df['Price_24K'].iloc[-1]), 2),
        'latest_22k': round(float(df['Price_22K'].iloc[-1]), 2),
        'change_24k': round(float(df['Price_24K'].iloc[-1] - df['Price_24K'].iloc[-2]), 2),
        'change_22k': round(float(df['Price_22K'].iloc[-1] - df['Price_22K'].iloc[-2]), 2),
    }
    return jsonify(data)

@app.route('/api/predict')
def api_predict():
    days = int(request.args.get('days', 7))
    days = max(1, min(days, 30))

    df = load_data()
    model_24k = build_model(df['Price_24K'].values)
    model_22k = build_model(df['Price_22K'].values)

    pred_24k = forecast(model_24k, df['Price_24K'].tail(5).values, days)
    pred_22k = forecast(model_22k, df['Price_22K'].tail(5).values, days)

    last_date = df['Date'].max()
    future_dates = [(last_date + timedelta(days=i + 1)).strftime('%Y-%m-%d') for i in range(days)]

    return jsonify({
        'dates': future_dates,
        'predicted_24k': pred_24k,
        'predicted_22k': pred_22k,
    })


if __name__ == '__main__':
    app.run(debug=True, port=5000)
