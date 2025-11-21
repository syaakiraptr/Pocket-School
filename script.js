// script.js
let transactions = [];
let balance = 0;
let currentUser = null; // Menyimpan username pengguna yang sedang login
let allUsers = {}; // Menyimpan semua akun (username: password)
let myChart = null;

// --- UTILITY DAN INISIALISASI ---

function formatCurrency(amount) {
    // Memastikan format mata uang Indonesia (IDR)
    return amount.toLocaleString('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 });
}

function initApp() {
    loadAllUsers();
    // Coba memuat pengguna yang terakhir login
    const lastUser = localStorage.getItem('lastLoggedInUser');
    if (lastUser && allUsers[lastUser]) {
        currentUser = lastUser;
        loadData(); // Muat data pengguna ini
        showAppContent();
    } else {
        showLoginModal();
    }
}

function showLoginModal() {
    document.getElementById('app-content').style.display = 'none';
    document.getElementById('login-modal').style.display = 'block';
    // Set tanggal hari ini pada input
    document.getElementById('date').valueAsDate = new Date(); 
}

function showAppContent() {
    document.getElementById('login-modal').style.display = 'none';
    document.getElementById('app-content').style.display = 'grid';
    // Perbarui ucapan selamat datang
    document.getElementById('greeting-title').textContent = `Halo, ${currentUser || 'Siswa'}!`;
    document.getElementById('modal-username').textContent = currentUser;
    
    // Perbarui semua tampilan dan data
    updateBalance();
    renderTransactions();
    updateAIAdvice();
    updateChart();
}

// --- LOGIKA LOGIN / DAFTAR ---

function loadAllUsers() {
    const savedUsers = localStorage.getItem('pocketSchoolUsers');
    if (savedUsers) {
        allUsers = JSON.parse(savedUsers);
    }
}

function saveAllUsers() {
    localStorage.setItem('pocketSchoolUsers', JSON.stringify(allUsers));
}

function register() {
    const username = prompt("Masukkan username baru:");
    const password = prompt("Masukkan password:");

    if (!username || !password) {
        alert("Username dan password harus diisi.");
        return;
    }
    if (allUsers[username]) {
        alert("Username sudah terdaftar!");
        return;
    }

    allUsers[username] = { password: password, transactions: [] };
    saveAllUsers();
    alert(`Akun ${username} berhasil didaftarkan! Silakan masuk.`);
}

function login() {
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;

    if (allUsers[username] && allUsers[username].password === password) {
        currentUser = username;
        localStorage.setItem('lastLoggedInUser', currentUser);
        loadData();
        showAppContent();
    } else {
        alert("Username atau password salah!");
    }
}

function logout() {
    currentUser = null;
    transactions = [];
    localStorage.removeItem('lastLoggedInUser');
    alert("Anda telah berhasil logout.");
    toggleProfileModal(); // Tutup modal
    showLoginModal();
}

// --- PERSISTENSI DATA (Per Pengguna) ---

function saveData() {
    if (currentUser && allUsers[currentUser]) {
        allUsers[currentUser].transactions = transactions;
        saveAllUsers();
    }
}

function loadData() {
    if (currentUser && allUsers[currentUser]) {
        transactions = allUsers[currentUser].transactions || [];
    }
}

// --- FUNGSI TRANSAKSI DAN TAMPILAN ---

function updateBalance() {
    balance = transactions.reduce((total, t) => {
        return t.type === 'income' ? total + t.amount : total - t.amount;
    }, 0);
    // Format saldo ke IDR
    document.getElementById('current-balance').textContent = formatCurrency(balance);
}

function addTransaction() {
    const dateInput = document.getElementById('date');
    const amountInput = document.getElementById('amount');
    const typeInput = document.getElementById('type');
    const descriptionInput = document.getElementById('description');

    const amount = parseFloat(amountInput.value);
    const type = typeInput.value;
    const description = descriptionInput.value.trim();
    const date = dateInput.value; // Ambil nilai tanggal

    if (isNaN(amount) || amount <= 0 || description === "" || !date) {
        alert("Mohon isi semua data dengan benar.");
        return;
    }

    const newTransaction = {
        amount: amount,
        type: type,
        description: description,
        date: date // Simpan tanggal dalam format YYYY-MM-DD
    };

    transactions.push(newTransaction);
    
    amountInput.value = '';
    descriptionInput.value = '';
    dateInput.valueAsDate = new Date(); // Reset tanggal ke hari ini

    saveData();
    updateBalance();
    renderTransactions();
    updateAIAdvice();
    updateChart(); 
}

function renderTransactions() {
    const list = document.getElementById('transaction-list');
    list.innerHTML = ''; 

    // Urutkan transaksi berdasarkan tanggal terbaru
    const sortedTransactions = [...transactions].sort((a, b) => new Date(b.date) - new Date(a.date));

    sortedTransactions.forEach(t => {
        const listItem = document.createElement('li');
        const sign = t.type === 'income' ? '+' : '-';
        const dateStr = new Date(t.date).toLocaleDateString('id-ID');

        listItem.className = t.type;
        listItem.innerHTML = `
            <div>${dateStr} &mdash; ${t.description}</div>
            <span class="${t.type}">${sign} ${formatCurrency(t.amount)}</span>
        `;
        list.appendChild(listItem); 
    });
}

// --- FUNGSI PROFIL & PENGATURAN ---

function toggleProfileModal() {
    const modal = document.getElementById('profile-modal');
    // Hanya tampilkan jika sudah login
    if (currentUser) {
        modal.style.display = modal.style.display === "block" ? "none" : "block";
    } else {
        showLoginModal();
    }
}

function resetDataConfirmation() {
    if (confirm("PERINGATAN! Tindakan ini akan menghapus SEMUA data transaksi Anda secara permanen. Lanjutkan?")) {
        transactions = [];
        saveData();
        showAppContent(); // Muat ulang tampilan
        alert("Data transaksi berhasil direset!");
    }
}


// --- SISTEM DIAGRAM GABUNGAN (BAR CHART) ---

function updateChart() {
    const ctx = document.getElementById('expenseChart').getContext('2d');
    
    // Kelompokkan transaksi berdasarkan TIPE (Pemasukan vs Pengeluaran) per bulan
    const monthlySummary = transactions.reduce((acc, t) => {
        const monthYear = new Date(t.date).toLocaleDateString('id-ID', { year: 'numeric', month: 'short' });
        if (!acc[monthYear]) {
            acc[monthYear] = { income: 0, expense: 0 };
        }
        acc[monthYear][t.type] += t.amount;
        return acc;
    }, {});

    const labels = Object.keys(monthlySummary).sort(); // Urutkan bulan

    const incomeData = labels.map(month => monthlySummary[month].income);
    const expenseData = labels.map(month => monthlySummary[month].expense);

    if (myChart) {
        myChart.destroy();
    }

    myChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Pemasukan (IDR)',
                    data: incomeData,
                    backgroundColor: '#4CAF50', // Hijau untuk Pemasukan
                    borderWidth: 1
                },
                {
                    label: 'Pengeluaran (IDR)',
                    data: expenseData,
                    backgroundColor: '#E53935', // Merah untuk Pengeluaran
                    borderWidth: 1
                }
            ]
        },
        options: {
            responsive: true,
            plugins: {
                title: {
                    display: true,
                    text: 'Ringkasan Keuangan Bulanan (Pemasukan vs Pengeluaran)'
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value, index, values) {
                            return formatCurrency(value); // Format label Y-axis ke Rupiah
                        }
                    }
                }
            }
        }
    });
}

// --- BOT SARAN PINTAR (AI Sederhana) ---
// (Logika updateAIAdvice tetap sama, disesuaikan dengan format Rupiah)

function updateAIAdvice() {
    const aiFeedback = document.getElementById('ai-feedback');
    const expenses = transactions.filter(t => t.type === 'expense').map(t => t.amount);
    
    // 1. Cek Saldo Kritis
    if (balance < 50000 && balance > 0) {
        aiFeedback.innerHTML = `⚠️ **Peringatan Saldo Rendah!** Saldo Anda tinggal ${formatCurrency(balance)}. Waktunya menabung dan memprioritaskan kebutuhan sekolah.`;
        return;
    } else if (balance <= 0) {
        aiFeedback.innerHTML = "🛑 **Saldo Habis!** Saatnya meminta uang saku atau menahan diri untuk tidak jajan hari ini.";
        return;
    }

    // 2. Analisis Pengeluaran Mingguan
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    
    const recentExpenses = transactions.filter(t => t.type === 'expense' && new Date(t.date) > oneWeekAgo);
    
    if (recentExpenses.length > 5) {
        const totalRecentExpense = recentExpenses.reduce((sum, amount) => sum + amount.amount, 0);
        const dailyAverage = totalRecentExpense / 7;

        const monthlyTarget = 600000; 
        const dailyTarget = monthlyTarget / 30; 

        if (dailyAverage > dailyTarget * 1.5) {
            aiFeedback.innerHTML = `🔥 **Boros Seminggu Terakhir!** Rata-rata harian Anda ${formatCurrency(dailyAverage)}. Coba kurangi jajan non-esensial!`;
        } else if (dailyAverage < dailyTarget * 0.5) {
            aiFeedback.innerHTML = "🎉 **Siswa Teladan Keuangan!** Anda sangat hemat minggu ini. Dana sisa bisa digunakan untuk membeli buku impian Anda.";
        } else {
            aiFeedback.innerHTML = "👍 **Pola Stabil.** Pengeluaran Anda terkontrol. Terus pantau agar tidak melebihi batas bulanan.";
        }
    } else {
        aiFeedback.innerHTML = "Masih butuh data pengeluaran yang lebih banyak (minimal 5 transaksi) dalam seminggu terakhir untuk analisis pola yang akurat.";
    }
}


// Panggil fungsi inisialisasi saat halaman dimuat
window.onload = initApp;