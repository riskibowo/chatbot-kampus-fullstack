document.addEventListener("DOMContentLoaded", () => {
    const chatBox = document.getElementById('chat-box');
    const userInput = document.getElementById('user-input');
    const sendBtn = document.getElementById('send-btn');
    const sessionId = 'session_' + Date.now();

    function appendMessage(text, sender) { /* ... (Fungsi ini tetap sama) ... */ }

    // FUNGSI BARU untuk menampilkan tombol pilihan
    function appendSuggestions(suggestions) {
        const suggestionContainer = document.createElement('div');
        suggestionContainer.classList.add('suggestion-container');

        suggestions.forEach(suggestionText => {
            const button = document.createElement('button');
            button.classList.add('suggestion-btn');
            button.innerText = suggestionText;
            button.addEventListener('click', () => {
                userInput.value = suggestionText;
                sendMessage();
            });
            suggestionContainer.appendChild(button);
        });
        chatBox.appendChild(suggestionContainer);
        chatBox.scrollTop = chatBox.scrollHeight;
    }

    async function getBotResponse(userText) { /* ... (Fungsi ini tetap sama) ... */ }

    async function sendMessage() {
        const userText = userInput.value.trim();
        if (userText === "") return;
        appendMessage(userText, 'user');
        userInput.value = "";
        
        // Hapus saran lama jika ada
        document.getElementById('suggestion-chips')?.remove();
        document.querySelectorAll('.suggestion-container').forEach(el => el.remove());

        appendMessage("...", 'bot-typing');
        const typingIndicator = chatBox.querySelector('.bot-typing');
        
        const data = await getBotResponse(userText); // Ganti nama variabel dari botAnswer ke data
        
        if (typingIndicator) typingIndicator.remove();

        // --- LOGIKA BARU DI SINI ---
        // Cek apakah server mengirim jawaban langsung atau pilihan
        if (data.suggestions) {
            // Jika ada pilihan, tampilkan pesan pengantar lalu tombolnya
            appendMessage(data.answer, 'bot');
            appendSuggestions(data.suggestions);
        } else {
            // Jika jawaban langsung, tampilkan seperti biasa
            appendMessage(data.answer, 'bot');
        }
    }
    
    // Hapus event listener untuk suggestion-chips lama
    // sendBtn.addEventListener... dan userInput.addEventListener tetap sama

    sendBtn.addEventListener('click', sendMessage);
    userInput.addEventListener('keyup', (event) => {
        if (event.key === "Enter") sendMessage();
    });
});