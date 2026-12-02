import {firebaseConfig} from "./config.js";
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// Firebase inicia la restauración de Auth al crear esta instancia. La vista
// sigue esperando su callback y el perfil correspondiente antes de usarla.
const llave = firebaseConfig?.apiKey;
const app = llave && !llave.startsWith("PEGA") ? initializeApp(firebaseConfig) : null;
export const sesionInicial = app && {app, inicio:Math.round(performance.now()), auth:getAuth(app)};
