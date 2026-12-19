import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCMIz8mtsQ9P5fhjESGdckQP9QUFczevMk",
  authDomain: "tesseratrix-buzzer.firebaseapp.com",
  databaseURL: "https://tesseratrix-buzzer-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "tesseratrix-buzzer",
  storageBucket: "tesseratrix-buzzer.firebasestorage.app",
  messagingSenderId: "739966065009",
  appId: "1:739966065009:web:1a029a28a4ef654e08bed0"
  // Paste your Firebase configuration here
};

const app = initializeApp(firebaseConfig);

export const database = getDatabase(app);
export const auth = getAuth(app);