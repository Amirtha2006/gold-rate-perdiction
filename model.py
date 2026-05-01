import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import train_test_split
from sklearn.metrics import mean_squared_error, r2_score
from datetime import timedelta
import pickle
import os

class GoldPricePredictor:
    def __init__(self, data_path='gold_prices.csv'):
        self.data_path = data_path
        self.model_24k = RandomForestRegressor(n_estimators=100, random_state=42)
        self.model_22k = RandomForestRegressor(n_estimators=100, random_state=42)
        self.load_data()

    def load_data(self):
        if not os.path.exists(self.data_path):
            raise FileNotFoundError(f"Data file {self.data_path} not found.")
        self.df = pd.read_csv(self.data_path)
        self.df['Date'] = pd.to_datetime(self.df['Date'])
        self.df = self.df.sort_values('Date')

    def create_lags(self, df, column, lags=5):
        df_lagged = df.copy()
        for i in range(1, lags + 1):
            df_lagged[f'{column}_lag_{i}'] = df_lagged[column].shift(i)
        return df_lagged.dropna()

    def train(self):
        # Training for 24K
        df_24k = self.create_lags(self.df[['Date', 'Price_24K']], 'Price_24K')
        X_24k = df_24k.filter(like='lag')
        y_24k = df_24k['Price_24K']
        
        # Training for 22K
        df_22k = self.create_lags(self.df[['Date', 'Price_22K']], 'Price_22K')
        X_22k = df_22k.filter(like='lag')
        y_22k = df_22k['Price_22K']

        self.model_24k.fit(X_24k, y_24k)
        self.model_22k.fit(X_22k, y_22k)
        
        print("Models trained successfully.")

    def predict_future(self, days_to_predict=7):
        # Predict 24K
        predictions_24k = []
        current_data_24k = self.df['Price_24K'].tail(5).values.tolist()
        
        for _ in range(days_to_predict):
            X = np.array(current_data_24k[-5:][::-1]).reshape(1, -1)
            pred = self.model_24k.predict(X)[0]
            predictions_24k.append(pred)
            current_data_24k.append(pred)

        # Predict 22K
        predictions_22k = []
        current_data_22k = self.df['Price_22K'].tail(5).values.tolist()
        
        for _ in range(days_to_predict):
            X = np.array(current_data_22k[-5:][::-1]).reshape(1, -1)
            pred = self.model_22k.predict(X)[0]
            predictions_22k.append(pred)
            current_data_22k.append(pred)

        last_date = self.df['Date'].max()
        future_dates = [last_date + timedelta(days=i+1) for i in range(days_to_predict)]
        
        return pd.DataFrame({
            'Date': future_dates,
            'Predicted_24K': predictions_24k,
            'Predicted_22K': predictions_22k
        })

if __name__ == "__main__":
    from datetime import timedelta
    predictor = GoldPricePredictor()
    predictor.train()
    future = predictor.predict_future(7)
    print(future)
