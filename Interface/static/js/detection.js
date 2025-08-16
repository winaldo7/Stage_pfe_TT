const imageUpload = document.getElementById('imageUpload');
const preview = document.getElementById('preview');
const webcamBtn = document.getElementById('webcamBtn');
const webcam = document.getElementById('webcam');
const canvas = document.getElementById('canvas');
const detectBtn = document.getElementById('detectBtn');
const resultSection = document.getElementById('resultSection');
const resultText = document.getElementById('resultText');
const confidenceText = document.getElementById('confidenceText');

let webcamActive = false;

// Affichage preview image lors du chargement fichier
imageUpload.addEventListener('change', () => {
    resultSection.style.display = "none";

    const file = imageUpload.files[0];
    if (file) {
        preview.src = URL.createObjectURL(file);
        preview.style.display = "block";
        webcam.style.display = "none";
        canvas.style.display = "none";

        // Si la webcam était active, la désactiver proprement
        if (webcamActive) {
            if (webcam.srcObject) {
                webcam.srcObject.getTracks().forEach(track => track.stop());
            }
            webcam.style.display = "none";
            webcamActive = false;
            webcamBtn.textContent = "📷 Activer la Webcam";
        }
    }
});

// Activation / désactivation webcam (UN seul listener, pas de doublons)
webcamBtn.addEventListener('click', async () => {
    resultSection.style.display = "none";

    if (!webcamActive) {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: true });
            webcam.srcObject = stream;
            webcam.style.display = "block";
            preview.style.display = "none";
            canvas.style.display = "none";
            webcamActive = true;
            webcamBtn.textContent = "⛔ Désactiver la Webcam";
        } catch (err) {
            alert("Impossible d'accéder à la webcam : " + err);
        }
    } else {
        // Désactivation de la webcam
        if (webcam.srcObject) {
            webcam.srcObject.getTracks().forEach(track => track.stop());
        }
        webcam.style.display = "none";
        webcamActive = false;
        webcamBtn.textContent = "📷 Activer la Webcam";
    }
});

detectBtn.addEventListener('click', async () => {
    if (webcamActive) {
        // Capture image webcam en Base64
        const ctx = canvas.getContext('2d');
        canvas.width = webcam.videoWidth;
        canvas.height = webcam.videoHeight;
        ctx.drawImage(webcam, 0, 0, canvas.width, canvas.height);
        const base64Image = canvas.toDataURL("image/jpeg").split(",")[1];

        // Affiche la capture et désactive la webcam
        canvas.style.display = "block";
        preview.style.display = "none";
        webcam.style.display = "none";

        if (webcam.srcObject) {
            webcam.srcObject.getTracks().forEach(track => track.stop());
        }
        webcam.srcObject = null;
        webcamActive = false;
        webcamBtn.textContent = "📷 Activer la Webcam";

        sendToServer(base64Image);

    } else if (imageUpload.files.length > 0) {
        // Lecture fichier image et conversion en Base64
        const file = imageUpload.files[0];
        const reader = new FileReader();
        reader.onload = function(e) {
            const base64Image = e.target.result.split(",")[1];

            // Affiche preview image
            preview.style.display = "block";
            canvas.style.display = "none";
            webcam.style.display = "none";

            sendToServer(base64Image);
        };
        reader.readAsDataURL(file);
    } else {
        alert("Veuillez sélectionner une image ou activer la webcam.");
    }
});

// Envoi au serveur en JSON
async function sendToServer(base64Image) {
    try {
        const response = await fetch("/predict", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ image: base64Image })
        });

        const data = await response.json();

        if (data.error) {
            alert("Erreur : " + data.error);
            return;
        }

        // Affichage du résultat
        resultText.textContent = `Émotion détectée : ${data.emotion}`;
        confidenceText.textContent = `Confiance : ${data.confidence}`;
        resultSection.style.display = "block";

    } catch (error) {
        alert("Erreur lors de l'envoi de l'image : " + error);
    }
}
