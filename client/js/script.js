document.addEventListener("DOMContentLoaded", () => {
    const chatBox = document.getElementById('chat-box');
    const userInput = document.getElementById('user-input');
    const sendBtn = document.getElementById('send-btn');
    const suggestionChipsContainer = document.getElementById('suggestion-chips');

    // Membuat ID Sesi unik saat chatbot dimuat
    const sessionId = 'session_' + Date.now() + Math.random().toString(36).substr(2, 9);

    function appendMessage(text, sender) {
        // ... (fungsi ini tidak berubah)
    }

    async function getBotResponse(userText) {
        try {
            const response = await fetch('http://localhost:3000/api/ask', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                // Kirim pertanyaan DAN sessionId ke server
                body: JSON.stringify({ 
                    question: userText,
                    sessionId: sessionId 
                }),
            });

            if (!response.ok) throw new Error('Network response was not ok');
            const data = await response.json();
            return data.answer;

        } catch (error) {
            console.error('Error fetching bot response:', error);
            return 'Maaf, ada masalah koneksi ke server. Coba lagi nanti.';
        }
    }

    async function sendMessage() {
        // ... (fungsi ini tidak berubah)
    }
    
    // ... (sisa kode event listener tidak berubah)
});