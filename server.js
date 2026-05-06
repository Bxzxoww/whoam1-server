const WebSocket = require('ws');


const SECRET_KEY = process.env.SECRET_KEY;
if (!SECRET_KEY) { console.error('SECRET_KEY no definida'); process.exit(1); }


const PORT = process.env.PORT || 8080;
const wss = new WebSocket.Server({ port: PORT });

let phoneClient = null;
let pcClients = [];

console.log(`Servidor whoam1 corriendo en puerto ${PORT}`);

wss.on('connection', (ws) => {
    ws.on('message', (data) => {
        try {
            const msg = JSON.parse(data);

            
            if (msg.type === 'auth') {
                if (msg.key !== SECRET_KEY) {
                    ws.send(JSON.stringify({ type: 'error', message: 'Clave incorrecta' }));
                    ws.close();
                    return;
                }

                if (msg.role === 'phone') {
                    phoneClient = ws;
                    ws.role = 'phone';
                    ws.send(JSON.stringify({ type: 'auth_ok', role: 'phone' }));
                    notifyPCs({ type: 'phone_connected' });
                    console.log('📱 Cel conectado');
                } else if (msg.role === 'pc') {
                    pcClients.push(ws);
                    ws.role = 'pc';
                    ws.send(JSON.stringify({ 
                        type: 'auth_ok', 
                        role: 'pc',
                        phone_connected: phoneClient !== null
                    }));
                    console.log('💻 PC conectado');
                }
                return;
            }

            
            if (ws.role === 'pc' && msg.type === 'command') {
                if (phoneClient && phoneClient.readyState === WebSocket.OPEN) {
                    phoneClient.send(JSON.stringify(msg));
                } else {
                    ws.send(JSON.stringify({ type: 'error', message: 'Cel no conectado' }));
                }
                return;
            }

            
            if (ws.role === 'phone') {
                notifyPCs(msg);
                return;
            }

        } catch (e) {
            console.error('Error:', e.message);
        }
    });

    ws.on('close', () => {
        if (ws.role === 'phone') {
            phoneClient = null;
            notifyPCs({ type: 'phone_disconnected' });
            console.log('📱 Cel desconectado');
        } else if (ws.role === 'pc') {
            pcClients = pcClients.filter(c => c !== ws);
            console.log('💻 PC desconectado');
        }
    });
});

function notifyPCs(msg) {
    pcClients.forEach(pc => {
        if (pc.readyState === WebSocket.OPEN) {
            pc.send(JSON.stringify(msg));
        }
    });
}
