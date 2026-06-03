import "./styles.css";
import { createTransaction, deleteTransaction, fetchTransactions, updateTransaction } from "./services/transactionService";
import { calculateBalance, calculateExpense, calculateIncome } from "./utils/calculations";

const app = document.querySelector("#app");

const incomeCategories = ["Gaji", "Bonus", "Penjualan", "Lainnya"];
const expenseCategories = ["Makan", "Transportasi", "Belanja", "Tagihan", "Lainnya"];
let currentTransactions = [];
let editingTransactionId = null;
let deletingTransactionId = null;
const activeFilters = {
  date: "",
  month: ""
};

const formatCurrency = (amount) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(amount);

const formatDate = (date) =>
  new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date(date));

const renderTransactions = (transactionData) =>
  transactionData
    .map((transaction) => {
      const isIncome = transaction.type === "income";
      const amountClass = isIncome ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400";
      const typeLabel = isIncome ? "Income" : "Expense";
      const typeClass = isIncome
        ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20"
        : "bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/20";

      return `
        <article class="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition duration-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-[1fr_auto] sm:items-center">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="text-sm font-semibold text-slate-900 dark:text-slate-50">${transaction.category}</h3>
              <span class="rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${typeClass}">${typeLabel}</span>
            </div>
            <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">${formatDate(transaction.date)} - ${transaction.note || "Tanpa catatan"}</p>
          </div>
          <div class="flex items-center justify-between gap-4 sm:justify-end">
            <p class="text-sm font-bold ${amountClass}">${isIncome ? "+" : "-"} ${formatCurrency(transaction.amount)}</p>
            <div class="flex items-center gap-2">
              <button type="button" data-edit-id="${transaction.id}" class="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-indigo-200 hover:text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:text-slate-400 dark:hover:border-indigo-500 dark:hover:text-indigo-300" aria-label="Edit transaksi ${transaction.category}">
                <span aria-hidden="true">Edit</span>
              </button>
              <button type="button" data-delete-id="${transaction.id}" class="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-red-200 hover:text-red-600 focus:outline-none focus:ring-2 focus:ring-red-500 dark:border-slate-700 dark:text-slate-400 dark:hover:border-red-500 dark:hover:text-red-300" aria-label="Hapus transaksi ${transaction.category}">
                <span aria-hidden="true">Del</span>
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");

const renderCategoryOptions = (categories) =>
  categories.map((category) => `<option value="${category}">${category}</option>`).join("");

const renderLoadingState = () => `
  <div class="grid gap-3" aria-label="Memuat transaksi">
    ${Array.from({ length: 3 })
      .map(
        () => `
          <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div class="animate-pulse space-y-3">
              <div class="h-4 w-1/3 rounded bg-slate-200 dark:bg-slate-800"></div>
              <div class="h-3 w-2/3 rounded bg-slate-200 dark:bg-slate-800"></div>
              <div class="h-4 w-1/4 rounded bg-slate-200 dark:bg-slate-800"></div>
            </div>
          </div>
        `
      )
      .join("")}
  </div>
`;

const renderEmptyState = () => `
  <div class="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm dark:border-slate-700 dark:bg-slate-900">
    <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300" aria-hidden="true">0</div>
    <h3 class="mt-4 text-sm font-semibold text-slate-950 dark:text-white">Belum ada transaksi</h3>
    <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Tambahkan transaksi pertama Anda</p>
  </div>
`;

const renderFilteredEmptyState = () => `
  <div class="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm dark:border-slate-700 dark:bg-slate-900">
    <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-300" aria-hidden="true">0</div>
    <h3 class="mt-4 text-sm font-semibold text-slate-950 dark:text-white">Transaksi tidak ditemukan</h3>
    <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Ubah filter tanggal atau bulan</p>
  </div>
`;

const renderErrorState = () => `
  <div class="rounded-2xl border border-red-200 bg-red-50 p-6 text-center shadow-sm dark:border-red-500/20 dark:bg-red-500/10">
    <h3 class="text-sm font-semibold text-red-700 dark:text-red-300">Terjadi kesalahan saat memuat data</h3>
    <button id="retry-fetch-button" type="button" class="mt-4 min-h-11 rounded-2xl bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 dark:focus:ring-offset-slate-950">
      Coba Lagi
    </button>
  </div>
`;

app.innerHTML = `
  <div class="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
    <header class="sticky top-0 z-20 border-b border-slate-200/80 bg-white/85 backdrop-blur dark:border-slate-800/80 dark:bg-slate-950/80">
      <nav class="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8" aria-label="Navigasi utama">
        <a href="#" class="flex min-w-0 items-center gap-3" aria-label="Daily Cashflow dashboard">
          <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-sm font-bold text-white shadow-sm">DC</span>
          <span class="min-w-0">
            <span class="block truncate text-base font-bold text-slate-950 dark:text-white">Daily Cashflow</span>
            <span class="block truncate text-xs text-slate-500 dark:text-slate-400">Pantau kas harian</span>
          </span>
        </a>
        <button type="button" class="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-200 hover:text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-500 dark:hover:text-indigo-300" aria-label="Ubah tema">
          <span aria-hidden="true">Mode</span>
          <span>System</span>
        </button>
      </nav>
    </header>

    <main class="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 lg:px-8">
      <section class="grid gap-4 lg:grid-cols-[1.35fr_1fr_1fr]" aria-label="Ringkasan cashflow">
        <article class="rounded-3xl border border-indigo-500/20 bg-indigo-600 p-6 text-white shadow-sm">
          <p class="text-sm font-medium text-indigo-100">Current Balance</p>
          <h1 id="current-balance" class="mt-3 text-3xl font-bold">${formatCurrency(0)}</h1>
          <div class="mt-6 grid grid-cols-2 gap-3">
            <div class="rounded-2xl bg-white/10 p-3 backdrop-blur">
              <p class="text-xs text-indigo-100">Income</p>
              <p id="balance-income" class="mt-1 text-sm font-semibold">${formatCurrency(0)}</p>
            </div>
            <div class="rounded-2xl bg-white/10 p-3 backdrop-blur">
              <p class="text-xs text-indigo-100">Expense</p>
              <p id="balance-expense" class="mt-1 text-sm font-semibold">${formatCurrency(0)}</p>
            </div>
          </div>
        </article>

        <article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p class="text-sm font-medium text-slate-500 dark:text-slate-400">Total Income</p>
          <p id="total-income" class="mt-3 text-2xl font-semibold text-slate-950 dark:text-white">${formatCurrency(0)}</p>
          <p class="mt-4 inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20">Realtime</p>
        </article>

        <article class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p class="text-sm font-medium text-slate-500 dark:text-slate-400">Total Expense</p>
          <p id="total-expense" class="mt-3 text-2xl font-semibold text-slate-950 dark:text-white">${formatCurrency(0)}</p>
          <p class="mt-4 inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/20">Realtime</p>
        </article>
      </section>

      <section class="mt-6 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <section class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900" aria-labelledby="transaction-form-title">
          <div class="flex items-start justify-between gap-4">
            <div>
              <h2 id="transaction-form-title" class="text-xl font-semibold text-slate-950 dark:text-white">Tambah Transaksi</h2>
              <p id="transaction-form-description" class="mt-1 text-sm text-slate-500 dark:text-slate-400">Isi data sesuai transaksi harian Anda.</p>
            </div>
            <span id="form-mode-badge" class="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20">Create</span>
          </div>

          <form id="transaction-form" class="mt-5 grid gap-4" aria-label="Form transaksi">
            <div id="form-message" class="hidden rounded-xl border px-3 py-2 text-sm" role="status" aria-live="polite"></div>

            <label class="grid gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              Date
              <input id="date" name="date" type="date" class="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white" required />
            </label>

            <div class="grid gap-4 sm:grid-cols-2">
              <label class="grid gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                Type
                <select id="type" name="type" class="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white" required>
                  <option value="">Pilih type</option>
                  <option value="income">Income</option>
                  <option value="expense">Expense</option>
                </select>
              </label>

              <label class="grid gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                Category
                <select id="category" name="category" class="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white" required>
                  <option value="">Pilih category</option>
                </select>
              </label>
            </div>

            <label class="grid gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              Amount
              <input id="amount" name="amount" type="number" min="1" placeholder="250000" class="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white" required />
            </label>

            <label class="grid gap-2 text-sm font-medium text-slate-700 dark:text-slate-200">
              Note
              <textarea id="note" name="note" rows="4" placeholder="Catatan transaksi" class="rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"></textarea>
            </label>

            <div class="grid gap-3 sm:grid-cols-[1fr_auto]">
              <button id="submit-button" type="submit" class="min-h-11 rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-400 dark:focus:ring-offset-slate-900">
                Simpan Transaksi
              </button>
              <button id="cancel-edit-button" type="button" class="hidden min-h-11 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-200 hover:text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-indigo-500 dark:hover:text-indigo-300">
                Batal
              </button>
            </div>
          </form>
        </section>

        <section class="min-w-0" aria-labelledby="transaction-list-title">
          <div class="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 id="transaction-list-title" class="text-xl font-semibold text-slate-950 dark:text-white">Riwayat Transaksi</h2>
                <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">Data terbaru dari Supabase.</p>
              </div>
              <span id="transaction-count" class="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">Memuat</span>
            </div>

            <div class="mt-5 grid gap-3 sm:grid-cols-3" aria-label="Filter transaksi">
              <input id="date-filter" type="date" class="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white" aria-label="Filter tanggal" />
              <input id="month-filter" type="month" class="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white" aria-label="Filter bulan" />
              <button id="clear-filter-button" type="button" class="min-h-11 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-200 hover:text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-indigo-500 dark:hover:text-indigo-300">
                Reset Filter
              </button>
            </div>
          </div>

          <div id="transaction-list" class="mt-4 grid gap-3">
            ${renderLoadingState()}
          </div>
        </section>
      </section>

      <button type="button" class="fixed bottom-6 right-6 inline-flex h-14 w-14 items-center justify-center rounded-3xl bg-indigo-600 text-2xl font-semibold text-white shadow-lg transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 dark:focus:ring-offset-slate-950" aria-label="Tambah transaksi cepat">
        +
      </button>
    </main>

    <div id="delete-modal" class="fixed inset-0 z-50 hidden items-center justify-center bg-slate-950/60 px-4 py-6 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="delete-modal-title">
      <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <div class="flex items-start justify-between gap-4">
          <div>
            <h2 id="delete-modal-title" class="text-xl font-semibold text-slate-950 dark:text-white">Hapus Transaksi?</h2>
            <p id="delete-modal-description" class="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
              Transaksi ini akan dihapus setelah Anda mengonfirmasi tindakan.
            </p>
          </div>
          <button id="close-delete-modal-button" type="button" class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-slate-300 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:text-slate-400 dark:hover:border-slate-600 dark:hover:text-white" aria-label="Tutup modal hapus">
            X
          </button>
        </div>
        <div id="delete-message" class="mt-4 hidden rounded-xl border px-3 py-2 text-sm" role="status" aria-live="polite"></div>
        <div class="mt-6 grid gap-3 sm:grid-cols-2">
          <button id="cancel-delete-button" type="button" class="min-h-11 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-200 hover:text-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-indigo-500 dark:hover:text-indigo-300">
            Batal
          </button>
          <button id="confirm-delete-button" type="button" class="min-h-11 rounded-2xl bg-red-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-400 dark:focus:ring-offset-slate-900">
            Hapus Transaksi
          </button>
        </div>
      </div>
    </div>
  </div>
`;

const transactionForm = document.querySelector("#transaction-form");
const dateInput = document.querySelector("#date");
const typeInput = document.querySelector("#type");
const categoryInput = document.querySelector("#category");
const amountInput = document.querySelector("#amount");
const noteInput = document.querySelector("#note");
const formMessage = document.querySelector("#form-message");
const submitButton = document.querySelector("#submit-button");
const cancelEditButton = document.querySelector("#cancel-edit-button");
const transactionFormTitle = document.querySelector("#transaction-form-title");
const transactionFormDescription = document.querySelector("#transaction-form-description");
const formModeBadge = document.querySelector("#form-mode-badge");
const transactionList = document.querySelector("#transaction-list");
const transactionCount = document.querySelector("#transaction-count");
const dateFilterInput = document.querySelector("#date-filter");
const monthFilterInput = document.querySelector("#month-filter");
const clearFilterButton = document.querySelector("#clear-filter-button");
const currentBalanceElement = document.querySelector("#current-balance");
const balanceIncomeElement = document.querySelector("#balance-income");
const balanceExpenseElement = document.querySelector("#balance-expense");
const totalIncomeElement = document.querySelector("#total-income");
const totalExpenseElement = document.querySelector("#total-expense");
const deleteModal = document.querySelector("#delete-modal");
const deleteModalDescription = document.querySelector("#delete-modal-description");
const deleteMessage = document.querySelector("#delete-message");
const closeDeleteModalButton = document.querySelector("#close-delete-modal-button");
const cancelDeleteButton = document.querySelector("#cancel-delete-button");
const confirmDeleteButton = document.querySelector("#confirm-delete-button");

const setDefaultDate = () => {
  dateInput.value = new Date().toISOString().slice(0, 10);
};

const setFormMessage = (message, type = "success") => {
  const isSuccess = type === "success";
  formMessage.textContent = message;
  formMessage.className = `rounded-xl border px-3 py-2 text-sm ${
    isSuccess
      ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300"
      : "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300"
  }`;
};

const clearFormMessage = () => {
  formMessage.textContent = "";
  formMessage.className = "hidden rounded-xl border px-3 py-2 text-sm";
};

const setDeleteMessage = (message) => {
  deleteMessage.textContent = message;
  deleteMessage.className =
    "mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-300";
};

const clearDeleteMessage = () => {
  deleteMessage.textContent = "";
  deleteMessage.className = "mt-4 hidden rounded-xl border px-3 py-2 text-sm";
};

const updateCategoryOptions = (selectedCategory = "") => {
  const selectedType = typeInput.value;
  const categories = selectedType === "income" ? incomeCategories : selectedType === "expense" ? expenseCategories : [];

  categoryInput.innerHTML = `<option value="">Pilih category</option>${renderCategoryOptions(categories)}`;
  categoryInput.value = selectedCategory;
};

const validateTransactionForm = (transactionData) => {
  if (!transactionData.date) {
    return "Date wajib diisi.";
  }

  if (!transactionData.type) {
    return "Type wajib dipilih.";
  }

  if (!["income", "expense"].includes(transactionData.type)) {
    return "Type tidak valid.";
  }

  if (!transactionData.category) {
    return "Category wajib dipilih.";
  }

  if (!transactionData.amount || transactionData.amount <= 0) {
    return "Amount harus lebih dari 0.";
  }

  return "";
};

const setSubmitState = (isSubmitting) => {
  submitButton.disabled = isSubmitting;
  submitButton.textContent = isSubmitting
    ? "Menyimpan..."
    : editingTransactionId
      ? "Update Transaksi"
      : "Simpan Transaksi";
};

const setCreateMode = () => {
  editingTransactionId = null;
  transactionFormTitle.textContent = "Tambah Transaksi";
  transactionFormDescription.textContent = "Isi data sesuai transaksi harian Anda.";
  formModeBadge.textContent = "Create";
  formModeBadge.className =
    "rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20";
  cancelEditButton.classList.add("hidden");
  submitButton.textContent = "Simpan Transaksi";
};

const setEditMode = (transaction) => {
  editingTransactionId = transaction.id;
  dateInput.value = transaction.date;
  typeInput.value = transaction.type;
  updateCategoryOptions(transaction.category);
  amountInput.value = transaction.amount;
  noteInput.value = transaction.note || "";
  transactionFormTitle.textContent = "Edit Transaksi";
  transactionFormDescription.textContent = "Perbarui data transaksi yang dipilih.";
  formModeBadge.textContent = "Edit";
  formModeBadge.className =
    "rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/20";
  cancelEditButton.classList.remove("hidden");
  submitButton.textContent = "Update Transaksi";
  clearFormMessage();
  transactionForm.scrollIntoView({ behavior: "smooth", block: "start" });
};

const openDeleteModal = (transaction) => {
  deletingTransactionId = transaction.id;
  clearDeleteMessage();
  deleteModalDescription.textContent = `Hapus transaksi ${transaction.category} sebesar ${formatCurrency(transaction.amount)}? Tindakan ini baru berjalan setelah Anda konfirmasi.`;
  deleteModal.classList.remove("hidden");
  deleteModal.classList.add("flex");
  confirmDeleteButton.focus();
};

const closeDeleteModal = () => {
  deletingTransactionId = null;
  clearDeleteMessage();
  deleteModal.classList.add("hidden");
  deleteModal.classList.remove("flex");
};

const setDeleteState = (isDeleting) => {
  confirmDeleteButton.disabled = isDeleting;
  confirmDeleteButton.textContent = isDeleting ? "Menghapus..." : "Hapus Transaksi";
};

const setTransactionCount = (count) => {
  transactionCount.textContent = `${count} transaksi`;
};

const hasActiveFilters = () => Boolean(activeFilters.date || activeFilters.month);

const filterTransactions = (transactionData) =>
  transactionData.filter((transaction) => {
    const matchesDate = activeFilters.date ? transaction.date === activeFilters.date : true;
    const matchesMonth = activeFilters.month ? transaction.date.startsWith(activeFilters.month) : true;

    return matchesDate && matchesMonth;
  });

const updateSummaryCards = (transactionData) => {
  const totalIncome = calculateIncome(transactionData);
  const totalExpense = calculateExpense(transactionData);
  const currentBalance = calculateBalance(transactionData);

  currentBalanceElement.textContent = formatCurrency(currentBalance);
  balanceIncomeElement.textContent = formatCurrency(totalIncome);
  balanceExpenseElement.textContent = formatCurrency(totalExpense);
  totalIncomeElement.textContent = formatCurrency(totalIncome);
  totalExpenseElement.textContent = formatCurrency(totalExpense);
};

const renderTransactionList = (transactions) => {
  currentTransactions = transactions;
  updateSummaryCards(transactions);
  renderFilteredTransactions();
};

const renderFilteredTransactions = () => {
  const filteredTransactions = filterTransactions(currentTransactions);
  const countText = hasActiveFilters()
    ? `${filteredTransactions.length} dari ${currentTransactions.length} transaksi`
    : `${currentTransactions.length} transaksi`;

  transactionCount.textContent = countText;
  transactionList.innerHTML = filteredTransactions.length
    ? renderTransactions(filteredTransactions)
    : hasActiveFilters()
      ? renderFilteredEmptyState()
      : renderEmptyState();
};

const renderTransactionError = () => {
  transactionCount.textContent = "Error";
  transactionList.innerHTML = renderErrorState();

  const retryFetchButton = document.querySelector("#retry-fetch-button");
  retryFetchButton.addEventListener("click", loadTransactions);
};

async function loadTransactions() {
  transactionCount.textContent = "Memuat";
  transactionList.innerHTML = renderLoadingState();

  const { data, error } = await fetchTransactions();

  if (error) {
    updateSummaryCards([]);
    renderTransactionError();
    return;
  }

  renderTransactionList(data);
}

typeInput.addEventListener("change", () => {
  updateCategoryOptions();
  clearFormMessage();
});

dateFilterInput.addEventListener("change", () => {
  activeFilters.date = dateFilterInput.value;
  renderFilteredTransactions();
});

monthFilterInput.addEventListener("change", () => {
  activeFilters.month = monthFilterInput.value;
  renderFilteredTransactions();
});

clearFilterButton.addEventListener("click", () => {
  activeFilters.date = "";
  activeFilters.month = "";
  dateFilterInput.value = "";
  monthFilterInput.value = "";
  renderFilteredTransactions();
});

cancelEditButton.addEventListener("click", () => {
  transactionForm.reset();
  setDefaultDate();
  updateCategoryOptions();
  setCreateMode();
  clearFormMessage();
});

transactionList.addEventListener("click", (event) => {
  const editButton = event.target.closest("[data-edit-id]");
  const deleteButton = event.target.closest("[data-delete-id]");

  if (editButton) {
    const transaction = currentTransactions.find((item) => item.id === editButton.dataset.editId);

    if (!transaction) {
      setFormMessage("Transaksi tidak ditemukan.", "error");
      return;
    }

    setEditMode(transaction);
  }

  if (deleteButton) {
    const transaction = currentTransactions.find((item) => item.id === deleteButton.dataset.deleteId);

    if (!transaction) {
      setFormMessage("Transaksi tidak ditemukan.", "error");
      return;
    }

    openDeleteModal(transaction);
  }
});

closeDeleteModalButton.addEventListener("click", closeDeleteModal);
cancelDeleteButton.addEventListener("click", closeDeleteModal);

deleteModal.addEventListener("click", (event) => {
  if (event.target === deleteModal) {
    closeDeleteModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !deleteModal.classList.contains("hidden")) {
    closeDeleteModal();
  }
});

confirmDeleteButton.addEventListener("click", async () => {
  if (!deletingTransactionId) {
    setDeleteMessage("Transaksi tidak ditemukan.");
    return;
  }

  setDeleteState(true);

  const { error } = await deleteTransaction(deletingTransactionId);

  setDeleteState(false);

  if (error) {
    setDeleteMessage("Gagal menghapus transaksi.");
    return;
  }

  closeDeleteModal();
  setFormMessage("Transaksi berhasil dihapus.");
  await loadTransactions();
});

transactionForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearFormMessage();

  const transactionPayload = {
    date: dateInput.value,
    type: typeInput.value,
    category: categoryInput.value,
    amount: Number(amountInput.value),
    note: noteInput.value.trim() || null
  };

  const validationMessage = validateTransactionForm(transactionPayload);

  if (validationMessage) {
    setFormMessage(validationMessage, "error");
    return;
  }

  setSubmitState(true);

  const { error } = editingTransactionId
    ? await updateTransaction(editingTransactionId, transactionPayload)
    : await createTransaction(transactionPayload);

  setSubmitState(false);

  if (error) {
    setFormMessage(editingTransactionId ? "Gagal mengupdate transaksi." : "Gagal menyimpan transaksi.", "error");
    return;
  }

  transactionForm.reset();
  setDefaultDate();
  updateCategoryOptions();
  setFormMessage(editingTransactionId ? "Transaksi berhasil diupdate." : "Transaksi berhasil disimpan.");
  setCreateMode();
  await loadTransactions();
});

setDefaultDate();
updateCategoryOptions();
loadTransactions();
