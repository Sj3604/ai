"""
Fake News Detection Model Training Script
Trains a Logistic Regression classifier on fake/real news dataset
"""
import pickle
import json
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report
import numpy as np

# Sample fake news dataset (ISOT-like structure)
# In production, use: https://www.kaggle.com/c/fake-news/data
training_data = [
    # Real news examples
    ("Stock market reaches new highs amid economic recovery", 1),
    ("Scientists discover breakthrough in renewable energy", 1),
    ("New vaccine approved by health authorities after trials", 1),
    ("Government announces infrastructure investment plan", 1),
    ("Technology company launches innovative product", 1),
    ("Economic growth reported in latest quarterly results", 1),
    ("Research team publishes findings in peer review journal", 1),
    ("Major company announces quarterly earnings report", 1),
    ("Universities launch new degree programs", 1),
    ("Hospital opens new wing with advanced equipment", 1),
    ("New trade agreement signed between countries", 1),
    ("Scientists confirm climate change data in study", 1),
    ("Court rules on major legal case with precedent", 1),
    ("Educational institution receives major donation", 1),
    ("Medical breakthrough offers new treatment option", 1),
    
    # Fake news examples
    ("Miracle cure found in secret forest hidden from public", 0),
    ("Celebrity reveals shocking secret government conspiracy", 0),
    ("Scientists prove ancient aliens built monuments", 0),
    ("Leaked documents expose massive cover up scandal", 0),
    ("Shocking truth about what government doesn't want known", 0),
    ("Unbelievable discovery changes everything we know", 0),
    ("Doctors hate this one weird trick discovered", 0),
    ("Exposed celebrity scandal nobody talks about", 0),
    ("Government hiding truth from population always", 0),
    ("Proof of conspiracy in official announcement", 0),
    ("Shocking revelation about world leaders", 0),
    ("Incredible discovery scientists can't explain", 0),
    ("Truth nobody wants you to know about", 0),
    ("Exposed scam by major corporation forever", 0),
]

print("📊 Fake News Detection Model Training")
print("=" * 50)

# Extract texts and labels
texts = [item[0] for item in training_data]
labels = [item[1] for item in training_data]

print(f"✓ Loaded {len(texts)} training samples")
print(f"  - Real news: {sum(labels)}")
print(f"  - Fake news: {len(labels) - sum(labels)}")

# Split data
X_train, X_test, y_train, y_test = train_test_split(
    texts, labels, test_size=0.2, random_state=42
)

print(f"\n✓ Split: {len(X_train)} train, {len(X_test)} test")

# TF-IDF Vectorization
print("\n🔤 Vectorizing text with TF-IDF...")
vectorizer = TfidfVectorizer(
    max_features=100,
    ngram_range=(1, 2),
    min_df=1,
    max_df=0.9,
    stop_words='english'
)

X_train_vec = vectorizer.fit_transform(X_train)
X_test_vec = vectorizer.transform(X_test)

print(f"✓ Vector shape: {X_train_vec.shape}")

# Train Logistic Regression
print("\n🤖 Training Logistic Regression...")
model = LogisticRegression(max_iter=1000, random_state=42, C=1.0)
model.fit(X_train_vec, y_train)

# Evaluate
y_pred = model.predict(X_test_vec)
accuracy = accuracy_score(y_test, y_pred)

print(f"✓ Training accuracy: {accuracy:.2%}")
print(f"\n📈 Classification Report:")
print(classification_report(y_test, y_pred, target_names=['Fake', 'Real']))

# Save model and vectorizer
print("\n💾 Saving model and vectorizer...")
with open('data/fake_news_model.pkl', 'wb') as f:
    pickle.dump(model, f)
print("✓ Model saved to data/fake_news_model.pkl")

with open('data/tfidf_vectorizer.pkl', 'wb') as f:
    pickle.dump(vectorizer, f)
print("✓ Vectorizer saved to data/tfidf_vectorizer.pkl")

print("\n✅ Model training complete!")
print("=" * 50)
