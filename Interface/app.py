from flask import Flask, render_template, request, redirect, url_for, session, jsonify
from flask_cors import CORS
from tensorflow.keras.models import load_model
import numpy as np
from PIL import Image
import base64
import io
import mysql.connector

# -------------------- INITIALISATION DE L'APPLICATION --------------------
app = Flask(__name__)
app.secret_key = "secret_key"  # Clé pour la session
CORS(app)

# -------------------- CONFIG MYSQL --------------------
db = mysql.connector.connect(
    host="localhost",
    user="root",         # Ton user MySQL WAMP
    password="",         # Ton mot de passe MySQL WAMP
    database="emotiondb"  # Nom de ta base de données
)
cursor = db.cursor(dictionary=True)

# -------------------- CHARGEMENT DES MODÈLES IA --------------------
model1 = load_model('DEF_ResNet50V2_v2_improve5.h5')
#model2 = load_model('DEF_ResNet50V2_v2_improve2.h5')
class_labels = ['colère', 'dégoût', 'peur', 'joie', 'neutre', 'tristesse', 'surprise']

# -------------------- ROUTE LOGIN --------------------
@app.route("/", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        username = request.form["username"]
        password = request.form["password"]

        cursor.execute("SELECT * FROM users WHERE username=%s AND password=%s", (username, password))
        user = cursor.fetchone()

        if user:
            session["username"] = user["username"]
            return redirect(url_for("detection"))
        else:
            return render_template("login.html", error="Identifiants incorrects")

    return render_template("login.html")

# -------------------- PAGE DÉTECTION (protégée) --------------------
@app.route("/detection")
def detection():
    if "username" not in session:
        return redirect(url_for("login"))
    return render_template("detection.html", username=session["username"])

# -------------------- API DE PRÉDICTION --------------------
@app.route('/predict', methods=['POST'])
def predict():
    try:
        data = request.get_json()

        if not data or "image" not in data:
            return jsonify({"error": "Aucune image reçue"}), 400

        img_data = data["image"]
        # Décodage base64 — selon le format envoyé, split ',' peut ne pas être nécessaire
        if ',' in img_data:
            img_bytes = base64.b64decode(img_data.split(',')[1])
        else:
            img_bytes = base64.b64decode(img_data)

        img = Image.open(io.BytesIO(img_bytes)).convert("RGB").resize((75, 75))

        img_array = np.array(img) / 255.0
        img_array = img_array.reshape((1, 75, 75, 3))

        pred1 = model1.predict(img_array, verbose=0)[0]
        #pred2 = model2.predict(img_array, verbose=0)[0]
        final_pred = pred1 #(pred1 + pred2) / 2


        if len(final_pred) != len(class_labels):
            return jsonify({
                'error': f"Incohérence: modèle sort {len(final_pred)} classes mais class_labels contient {len(class_labels)} éléments",
                'pred_values': final_pred.tolist()
            })

        predicted_class_index = np.argmax(final_pred)
        emotion = class_labels[predicted_class_index]
        confidence = round(float(final_pred[predicted_class_index] * 100), 2)

        return jsonify({
            'emotion': emotion,
            'confidence': f"{confidence}%",
            'probas': {class_labels[i]: round(float(prob * 100), 2) for i, prob in enumerate(final_pred)}
        })

    except Exception as e:
        print("Erreur dans /predict:", e)
        return jsonify({'error': str(e)}), 500

# -------------------- DÉCONNEXION --------------------
@app.route("/logout")
def logout():
    session.pop("username", None)
    return redirect(url_for("login"))


if __name__ == "__main__":
    app.run(debug=True)
