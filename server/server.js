// =================================================================
// IMPORTS LIBRARY
// =================================================================
const express = require('express');
const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const cors = require('cors');

// =================================================================
// KONFIGURASI DASAR
// =================================================================
dotenv.config();
const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Konfigurasi koneksi database dari file .env
const dbConfig = {
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
};
const pool = mysql.createPool(dbConfig);


// =================================================================
// MEMORI SESI & KALIMAT BASA-BASI
// =================================================================

// Untuk menyimpan konteks percakapan (topik aktif)
const chatSessions = {};

// Kumpulan kalimat pembuka untuk basa-basi
const openingPhrases = [
    "Tentu, ini informasinya ya:",
    "Baik, akan saya jelaskan mengenai pertanyaan Anda:",
    "Oke, mengenai hal tersebut, berikut adalah detailnya:",
    "Tentu saja! Berikut adalah jawaban yang saya temukan:",
    "Siap! Ini dia informasinya:"
];

// Kumpulan kalimat penutup untuk basa-basi
const closingPhrases = [
    "Semoga ini membantu ya.",
    "Apakah ada lagi yang bisa saya bantu?",
    "Jika ada pertanyaan lain, jangan ragu untuk bertanya lagi ya.",
    "Semoga informasinya bermanfaat.",
    "Senang bisa membantu!"
];

// Fungsi untuk memilih elemen acak dari sebuah array
function getRandomElement(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}


// =================================================================
// API ENDPOINT UTAMA CHATBOT
// =================================================================
app.post('/api/ask', async (req, res) => {
    const { question, sessionId } = req.body;

    if (!question || !sessionId) {
        return res.status(400).json({ error: 'Pertanyaan atau ID Sesi tidak valid.' });
    }

    try {
        let conversationTopic = chatSessions[sessionId] ? chatSessions[sessionId].active_topic : null;
        let modifiedQuestion = question;

        // Logika Kontekstual: Menggabungkan pertanyaan lanjutan dengan topik aktif
        const followUpKeywords = ['biaya', 'syarat', 'akreditasi', 'lokasi', 'prospek', 'dosen'];
        if (conversationTopic && followUpKeywords.some(keyword => question.toLowerCase().includes(keyword))) {
            modifiedQuestion = `${question} ${conversationTopic}`;
            console.log(`INFO: Pertanyaan dimodifikasi oleh konteks -> "${modifiedQuestion}"`);
        }
        
        const normalizedText = modifiedQuestion.toLowerCase().replace(/[^\w\s]/gi, '');
        const keywords = normalizedText.split(/\s+/).filter(word => word.length > 2);

        if (keywords.length === 0) {
            return res.json({ answer: 'Silakan ajukan pertanyaan yang lebih spesifik.' });
        }

        const whereClauses = keywords.map(() => `(question LIKE ? OR tags LIKE ?)`).join(' OR ');
        const queryParams = keywords.flatMap(keyword => [`%${keyword}%`, `%${keyword}%`]);
        const orderByClauses = keywords.map(keyword => `(CASE WHEN question LIKE ${pool.escape(`%${keyword}%`)} OR tags LIKE ${pool.escape(`%${keyword}%`)} THEN 1 ELSE 0 END)`).join(' + ');

        const sqlQuery = `
            SELECT answer, topic_context, (${orderByClauses}) AS relevance_score
            FROM qa_data
            WHERE ${whereClauses}
            ORDER BY relevance_score DESC
            LIMIT 1;
        `;
        
        const [rows] = await pool.query(sqlQuery, queryParams);

        if (rows.length > 0 && rows[0].relevance_score > 0) {
            const dbAnswer = rows[0].answer;
            const topic = rows[0].topic_context;

            if (topic) {
                chatSessions[sessionId] = { active_topic: topic };
                console.log(`INFO: Konteks untuk sesi ${sessionId} diatur -> "${topic}"`);
            }
            
            // --- Logika Basa-Basi Diterapkan di Sini ---
            const randomOpening = getRandomElement(openingPhrases);
            const randomClosing = getRandomElement(closingPhrases);
            
            // Gabungkan kalimat basa-basi dengan jawaban dari database
            const finalAnswer = `${randomOpening}\n\n${dbAnswer}\n\n${randomClosing}`;
            
            res.json({ answer: finalAnswer });

        } else {
            // Logika "Belajar": Simpan pertanyaan yang tidak terjawab ke database
            const logSql = 'INSERT INTO unanswered_questions (question, session_id) VALUES (?, ?)';
            await pool.query(logSql, [question, sessionId]);
            console.log(`LOG: Pertanyaan tak terjawab dicatat -> "${question}"`);

            res.json({ answer: 'Maaf, saya belum mengerti pertanyaan Anda. Tim kami akan meninjau pertanyaan ini agar saya bisa lebih pintar.' });
        }

    } catch (error) {
        console.error('ERROR: Terjadi kesalahan pada server:', error);
        res.status(500).json({ error: 'Terjadi kesalahan pada server.' });
    }
});


// =================================================================
// MENJALANKAN SERVER
// =================================================================
app.listen(port, () => {
    console.log(`🚀 Server berjalan di http://localhost:${port}`);
});