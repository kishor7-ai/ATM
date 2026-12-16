
/* ==========================================
   NOVABANK ATM SIMULATION SYSTEM
   Main JavaScript File
   Frontend: HTML, CSS, JavaScript
   Backend: Java Spring Boot
   Database: MySQL
========================================== */

const API_URL = "http://localhost:8080/api/atm";

// ==========================================
// 1. COMMON API FUNCTION
// ==========================================

async function apiRequest(endpoint, data) {

    const response = await fetch(API_URL + endpoint, {
        method: "POST",

        headers: {
            "Content-Type": "application/json"
        },

        body: JSON.stringify(data)
    });

    let result;

    try {
        result = await response.json();
    } catch {
        throw new Error("Invalid response from server.");
    }

    if (!response.ok) {
        throw new Error(
            result.message || result.error || "Something went wrong."
        );
    }

    return result;
}


// ==========================================
// 2. LOGIN FUNCTIONALITY
// ==========================================

const loginForm = document.getElementById("loginForm");

if (loginForm) {

    loginForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const account = document.getElementById("account").value.trim();
        const pin = document.getElementById("pin").value.trim();

        const errorElement = document.getElementById("loginError");
        const loginButton = loginForm.querySelector("button[type='submit']");

        errorElement.textContent = "";

        // Validate account number
        if (!account) {
            errorElement.textContent = "Please enter your account number.";
            return;
        }

        // Validate PIN
        if (!/^\d{4}$/.test(pin)) {
            errorElement.textContent = "Please enter a valid 4-digit PIN.";
            return;
        }

        try {

            loginButton.disabled = true;
            loginButton.textContent = "Verifying...";

            // Send login details to Java backend
            const result = await apiRequest("/login", {
                accountNumber: account,
                pin: pin
            });

            // Save demo login session
            sessionStorage.setItem("atmAccount", account);
            sessionStorage.setItem("atmPin", pin);

            // Redirect to dashboard
            window.location.href = "dashboard.html";

        } catch (error) {

            errorElement.textContent =
                error.message || "Invalid account number or PIN.";

        } finally {

            loginButton.disabled = false;
            loginButton.innerHTML = 'Login Securely <span>→</span>';

        }

    });

}


// ==========================================
// 3. DASHBOARD LOGIN CHECK
// ==========================================

const dashboardPage =
    document.getElementById("transactionList");

const account = sessionStorage.getItem("atmAccount");
const pin = sessionStorage.getItem("atmPin");

if (dashboardPage) {

    if (!account || !pin) {

        window.location.href = "login.html";

    } else {

        document.getElementById("display-account").textContent = account;
        document.getElementById("account-number").textContent = account;

        loadBalance();
        loadTransactions();

    }

}


// ==========================================
// 4. CHECK ACCOUNT BALANCE
// ==========================================

async function loadBalance() {

    if (!account || !pin) return;

    try {

        const result = await apiRequest("/balance", {
            accountNumber: account,
            pin: pin
        });

        const balanceElement = document.getElementById("balance");

        if (!balanceElement) return;

        const balance = Number(
            result.balance ?? result
        );

        if (!Number.isFinite(balance)) {
            throw new Error("Unable to read account balance.");
        }

        balanceElement.textContent =
            "₹" + balance.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });

    } catch (error) {

        console.error("Balance Error:", error);

    }

}


// ==========================================
// 5. OPEN DEPOSIT / WITHDRAW MODAL
// ==========================================

let currentAction = "";

function openModal(action) {

    currentAction = action;

    const modal = document.getElementById("transactionModal");

    if (!modal) return;

    document.getElementById("modalTitle").textContent =
        action === "deposit"
            ? "Deposit Money"
            : "Withdraw Money";

    document.getElementById("amount").value = "";

    document.getElementById("message").textContent = "";

    modal.style.display = "flex";

}


function closeModal() {

    const modal = document.getElementById("transactionModal");

    if (modal) {
        modal.style.display = "none";
    }

}


// ==========================================
// 6. DEPOSIT AND WITHDRAW MONEY
// ==========================================

const transactionForm =
    document.getElementById("transactionForm");

if (transactionForm) {

    transactionForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const amount = Number(
            document.getElementById("amount").value
        );

        const message = document.getElementById("message");

        const submitButton =
            transactionForm.querySelector("button[type='submit']");

        if (!Number.isFinite(amount) || amount <= 0) {

            message.textContent = "Please enter a valid amount.";
            return;

        }

        if (!account || !pin) {

            window.location.href = "login.html";
            return;

        }

        const endpoint =
            currentAction === "deposit"
                ? "/deposit"
                : "/withdraw";

        try {

            submitButton.disabled = true;
            submitButton.textContent = "Processing...";

            // Send transaction request to backend
            const result = await apiRequest(endpoint, {
                accountNumber: account,
                pin: pin,
                amount: amount
            });

            message.textContent =
                result.message || "Transaction successful!";

            // Update balance and transaction history
            await loadBalance();
            await loadTransactions();

            setTimeout(function () {
                closeModal();
            }, 1200);

        } catch (error) {

            message.textContent =
                error.message || "Transaction failed.";

        } finally {

            submitButton.disabled = false;
            submitButton.textContent = "Confirm";

        }

    });

}


// ==========================================
// 7. TRANSACTION HISTORY
// ==========================================

async function loadTransactions() {

    if (!account || !pin) return;

    const transactionList =
        document.getElementById("transactionList");

    if (!transactionList) return;

    try {

        const result = await apiRequest("/transactions", {
            accountNumber: account,
            pin: pin
        });

        const transactions = Array.isArray(result)
            ? result
            : result.transactions || [];

        if (transactions.length === 0) {

            transactionList.innerHTML = `
                <div class="empty-state">
                    No transactions found.
                </div>
            `;

            return;

        }

        transactionList.innerHTML = transactions.map(function (transaction) {

            const type = transaction.transactiontype || "Transaction";

            const amount = Number(transaction.amount || 0);

            const isDeposit =
                type.toLowerCase().includes("deposit");

            const sign = isDeposit ? "+" : "-";

            const color = isDeposit
                ? "#a6f3d0"
                : "#ff8585";

            const date =
                transaction.transactiondate ||
                transaction.createdAt ||
                "";

            return `
                <div class="transaction-row">

                    <div>
                        <strong>${escapeHTML(type)}</strong>

                        <div style="color:#91a2b6;margin-top:5px;">
                            ${escapeHTML(date)}
                        </div>
                    </div>

                    <span class="transaction-type"
                        style="color:${color}">
                        ${sign}₹${amount.toLocaleString("en-IN")}
                    </span>

                </div>
            `;

        }).join("");

    } catch (error) {

        console.error("Transaction Error:", error);

        transactionList.innerHTML = `
            <div class="empty-state">
                Unable to load transaction history.
            </div>
        `;

    }

}


// ==========================================
// 8. SAFE HTML DISPLAY
// ==========================================

function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, function (character) {

        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        }[character];

    });

}


// ==========================================
// 9. LOGOUT FUNCTION
// ==========================================

function logout() {

    sessionStorage.removeItem("atmAccount");
    sessionStorage.removeItem("atmPin");

    window.location.href = "login.html";

}


// ==========================================
// 10. CLOSE MODAL WHEN CLICKING OUTSIDE
// ==========================================

const transactionModal =
    document.getElementById("transactionModal");

if (transactionModal) {

    transactionModal.addEventListener("click", function (event) {

        if (event.target === transactionModal) {
            closeModal();
        }

    });

}


// ==========================================
// END OF NOVABANK ATM SCRIPT
// ==========================================
