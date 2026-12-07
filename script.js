
const QR_INTERVAL = 120;
let sessionActive = false;
let currentToken = "";
let currentExpiry = 0;
let currentSession = "";
let qrInterval = null;
let timerInterval = null;

const STORAGE_KEY = "smartattend_records";

const today = new Date().toLocaleDateString("en-IN");
document.getElementById("todayDate").textContent = today;

// Load saved attendance records
function getRecords() {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
}

function saveRecords(records) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

// Start attendance session
function startSession() {
    const subject = document.getElementById("subject").value.trim();

    if (!subject) {
        alert("Please enter the subject name.");
        return;
    }

    sessionActive = true;
    currentSession = crypto.randomUUID();

    document.getElementById("startBtn").disabled = true;
    document.getElementById("stopBtn").disabled = false;
    document.getElementById("subject").disabled = true;

    generateQR();
    qrInterval = setInterval(generateQR, QR_INTERVAL * 1000);
    timerInterval = setInterval(updateTimer, 1000);
}

// Generate a new QR code
function generateQR() {
    if (!sessionActive) return;

    currentToken = crypto.randomUUID();
    currentExpiry = Date.now() + QR_INTERVAL * 1000;

    const subject = document.getElementById("subject").value;

    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    url.searchParams.set("token", currentToken);
    url.searchParams.set("expires", currentExpiry);
    url.searchParams.set("session", currentSession);
    url.searchParams.set("subject", subject);

    document.getElementById("qrcode").innerHTML = "";

    new QRCode(document.getElementById("qrcode"), {
        text: url.toString(),
        width: 190,
        height: 190,
        correctLevel: QRCode.CorrectLevel.H
    });

    document.getElementById("qrStatus").textContent =
        "QR code is active. Scan it now!";
    updateTimer();
}

// Countdown
function updateTimer() {
    if (!sessionActive) return;

    const remaining = Math.max(
        0,
        Math.ceil((currentExpiry - Date.now()) / 1000)
    );

    document.getElementById("timer").textContent =
        "QR expires in: " + remaining + " seconds";
}

// Stop session
function stopSession() {
    sessionActive = false;

    clearInterval(qrInterval);
    clearInterval(timerInterval);

    document.getElementById("qrcode").innerHTML = "";
    document.getElementById("qrStatus").textContent =
        "Attendance session stopped.";
    document.getElementById("timer").textContent = "";

    document.getElementById("startBtn").disabled = false;
    document.getElementById("stopBtn").disabled = true;
    document.getElementById("subject").disabled = false;
}

// Student page detection
const params = new URLSearchParams(window.location.search);
const scannedToken = params.get("token");

if (scannedToken) {
    document.getElementById("teacherPage").classList.add("hidden");
    document.getElementById("studentPage").classList.remove("hidden");

    document.getElementById("studentSubject").textContent =
        params.get("subject") || "Attendance Session";

    const form = document.getElementById("attendanceForm");

    if (!params.get("expires") || !params.get("session")) {
        showMessage("Invalid attendance link.", "error");
        form.querySelector("button").disabled = true;
    }

    form.addEventListener("submit", function(event) {
        event.preventDefault();

        const name = document.getElementById("studentName").value.trim();
        const roll = document.getElementById("rollNumber").value.trim();
        const expiry = Number(params.get("expires"));
        const session = params.get("session");
        const subject = params.get("subject") || "Attendance Session";

        if (!name || !roll) {
            showMessage("Please enter all details.", "error");
            return;
        }

        if (!expiry || Date.now() > expiry) {
            showMessage("QR code expired! Please scan the new QR code.", "error");
            return;
        }

        const records = getRecords();

        const alreadyMarked = records.some(record =>
            record.session === session &&
            record.roll.toLowerCase() === roll.toLowerCase()
        );

        if (alreadyMarked) {
            showMessage("Attendance already marked for this session!", "error");
            return;
        }

        records.push({
            name: name,
            roll: roll,
            subject: subject,
            session: session,
            date: new Date().toLocaleDateString("en-IN"),
            time: new Date().toLocaleTimeString("en-IN"),
            status: "Present"
        });

        saveRecords(records);

        showMessage("Attendance marked successfully!", "success");

        form.querySelector("button").disabled = true;
    });
}

// Display messages
function showMessage(message, type) {
    const box = document.getElementById("message");
    box.textContent = message;
    box.className = type;
}

// Update teacher dashboard
function updateDashboard() {
    const records = getRecords();
    const todayRecords = records.filter(record =>
        record.date === today
    );

    const uniqueStudents = new Set(
        todayRecords.map(record => record.roll.toLowerCase())
    );

    document.getElementById("totalStudents").textContent =
        uniqueStudents.size;

    document.getElementById("presentStudents").textContent =
        uniqueStudents.size;

    document.getElementById("percentage").textContent =
        uniqueStudents.size > 0 ? "100%" : "0%";

    const tbody = document.getElementById("attendanceList");

    if (todayRecords.length === 0) {
        tbody.innerHTML =
            '<tr><td colspan="4" class="empty">No attendance records yet.</td></tr>';
        return;
    }

    tbody.innerHTML = todayRecords.map(record => `
        <tr>
            <td>${escapeHTML(record.name)}</td>
            <td>${escapeHTML(record.roll)}</td>
            <td>${escapeHTML(record.time)}</td>
            <td class="present">Present</td>
        </tr>
    `).join("");
}

// Prevent HTML injection in student details
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// Refresh dashboard when returning to teacher page
window.addEventListener("storage", updateDashboard);

if (!scannedToken) {
    updateDashboard();
    setInterval(updateDashboard, 2000);
}

