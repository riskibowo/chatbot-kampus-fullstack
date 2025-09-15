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

app.use(cors());
app.use(express.json());

const dbConfig = { /* ... (Konfigurasi database Anda tetap sama) ... */ };
const pool = mysql.createPool(dbConfig);

// =================================================================
// INISIALISASI MODEL AI & DATA STORE
// =================================================================
let qaDataStore = [];
let modelPipeline = null; // Variabel untuk menyimpan model AI yang sudah dimuat

const openingPhrases = ["Tentu, ini informasinya ya:", "Baik, akan saya jelaskan:", "Oke, mengenai hal tersebut:"];
const closingPhrases = ["Semoga ini membantu ya.", "Apakah ada lagi yang bisa saya bantu?", "Senang bisa membantu!"];
function getRandomElement(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

// Fungsi untuk menghitung kemiripan antara dua vector
function cosineSimilarity(vecA, vecB) {
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
        dotProduct += vecA[i] * vecB[i];
        normA += vecA[i] * vecA[i];
        normB += vecB[i] * vecB[i];
    }
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

// Fungsi untuk memuat model AI dan data dari database
async function initializeAIandData() {
    try {
        console.log("1. Mengimpor library @xenova/transformers...");
        const { pipeline } = await import('@xenova/transformers');
        
        console.log("2. Memuat model AI (feature-extraction)... Harap tunggu, ini mungkin butuh beberapa menit saat pertama kali.");
        modelPipeline = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
        console.log("✅ Model AI berhasil dimuat.");

        console.log("3. Memuat data Q&A dari database...");
        const [rows] = await pool.query('SELECT question, answer, tags, category FROM qa_data');
        
        console.log("4. Menghasilkan embedding untuk setiap pertanyaan di database...");
        for (const item of rows) {
            const embedding = await modelPipeline(item.question, { pooling: 'mean', normalize: true });
            qaDataStore.push({ ...item, embedding: Array.from(embedding.data) });
        }
        console.log(`✅ Berhasil memuat dan memproses ${qaDataStore.length} data Q&A.`);

    } catch (error) {
        console.error("❌ Gagal saat inisialisasi:", error);
        process.exit(1);
    }
}

// =================================================================
// API ENDPOINT UTAMA (DENGAN PENCARIAN SEMANTIK)
// =================================================================
app.post('/api/ask', async (req, res) => {
    const { question } = req.body;
    if (!question) {
        return res.status(400).json({ error: 'Pertanyaan tidak valid.' });
    }
    if (!modelPipeline) {
        return res.status(503).json({ error: 'Model AI belum siap, silakan coba lagi sesaat.' });
    }

    try {
        // 1. Ubah pertanyaan pengguna menjadi vector embedding
        const questionEmbedding = await modelPipeline(question, { pooling: 'mean', normalize: true });
        const questionVector = Array.from(questionEmbedding.data);

        // 2. Cari kemiripan dengan semua data di database
        let bestMatch = { score: -1, data: null };
        for (const item of qaDataStore) {
            const score = cosineSimilarity(questionVector, item.embedding);
            if (score > bestMatch.score) {
                bestMatch = { score: score, data: item };
            }
        }

        // 3. Berikan jawaban jika skor kemiripan cukup tinggi
        const SCORE_THRESHOLD = 0.7; // Angka threshold bisa disesuaikan (0.0 - 1.0)
        if (bestMatch.score > SCORE_THRESHOLD) {
            const dbAnswer = bestMatch.data.answer;
            const finalAnswer = `${getRandomElement(openingPhrases)}\n\n${dbAnswer}\n\n${getRandomElement(closingPhrases)}`;
            res.json({ answer: finalAnswer });
        } else {
            console.log(`LOG: Pertanyaan tak terjawab (skor rendah ${bestMatch.score.toFixed(2)}) -> "${question}"`);
            res.json({ answer: 'Maaf, saya belum begitu mengerti pertanyaan Anda. Bisa coba dengan kalimat lain yang lebih spesifik?' });
        }

    } catch (error) {
        console.error('ERROR:', error);
        res.status(500).json({ error: 'Terjadi kesalahan pada server.' });
    }
});

// =================================================================
// MENJALANKAN SERVER
// =================================================================
app.listen(port, async () => {
    // Lakukan inisialisasi AI dan data SEBELUM server siap
    await initializeAIandData();
    console.log(`🚀 Server berjalan di http://localhost:${port} dan siap menerima pertanyaan.`);
});