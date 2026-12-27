
/* =========================================
   NAMMUTE LOKAM - APP.JS
   ========================================= */

const today = new Date();
let shownMonth = new Date(today.getFullYear(), today.getMonth(), 1);

let currentSession = null;
let currentProfile = null;
let members = [];
let birthdays = [];
let wishes = [];
let chatChannel = null;
let floatingChatChannel = null;
let isSigningUp = false;

const $ = (id) => document.getElementById(id);


/* =========================================
   HELPERS
   ========================================= */

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showToast(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 3000);
}

function requireLogin() {
  if (currentSession) return true;

  showToast("Please login first ❤️");
  openAuthPage("login");
  return false;
}

function formatDate(month, day) {
  return new Date(2000, month - 1, day).toLocaleDateString(
    "en-IN",
    { day: "numeric", month: "short" }
  );
}

function isValidMonthDay(month, day) {
  return Number.isInteger(month) &&
    Number.isInteger(day) &&
    month >= 1 && month <= 12 &&
    day >= 1 &&
    day <= new Date(2000, month, 0).getDate();
}


/* =========================================
   AUTH VIEW
   ========================================= */

function updateAuthView() {
  document.body.classList.toggle("logged-out", !currentSession);

  const floatingChat = $("floatingChat");
  if (floatingChat) {
    floatingChat.classList.toggle("hidden", !currentSession);
  }

  document.querySelectorAll(".nav-link").forEach(button => {
    button.style.display = currentSession ? "" : "none";
  });
}


/* =========================================
   PROFILE
   ========================================= */

async function loadProfile() {
  if (!currentSession) return;

  const { data, error } = await supabaseClient
    .from("profiles")
    .select("*")
    .eq("id", currentSession.user.id)
    .maybeSingle();

  if (error) {
    console.error("Profile error:", error);
    showToast("Could not load profile.");
    return;
  }

  if (data) {
    currentProfile = data;
    return;
  }

  const defaultName =
    currentSession.user.user_metadata?.display_name || "";

  const { data: created, error: createError } =
    await supabaseClient
      .from("profiles")
      .insert({
        id: currentSession.user.id,
        display_name: defaultName,
        is_public: false
      })
      .select()
      .single();

  if (createError) {
    console.error("Create profile:", createError);
    showToast("Profile could not be created.");
    return;
  }

  currentProfile = created;
}


/* =========================================
   LOAD DATA
   ========================================= */

async function loadMembers() {
  if (!currentSession) return;

  const { data, error } = await supabaseClient
    .from("profiles")
    .select("id,display_name,bio,birthday_month,birthday_day,is_public")
    .eq("is_public", true)
    .order("display_name");

  if (error) {
    console.error("Members:", error);
    return;
  }

  members = data || [];
}

async function loadWishes() {
  if (!currentSession) return;

  const { data, error } = await supabaseClient
    .from("birthday_wishes")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    console.error("Wishes:", error);
    return;
  }

  wishes = data || [];
}

async function refreshData() {
  if (!currentSession) return;

  await Promise.all([
    loadMembers(),
    loadWishes()
  ]);

  birthdays = members.filter(member =>
    isValidMonthDay(
      Number(member.birthday_month),
      Number(member.birthday_day)
    )
  );

  renderDashboard();
}


/* =========================================
   DASHBOARD
   ========================================= */

function renderDashboard() {
  if (!currentSession) return;

  if ($("totalFriends")) {
    $("totalFriends").textContent = members.length;
  }

  const currentMonth = today.getMonth() + 1;
  const currentDay = today.getDate();

  const monthBirthdays = birthdays.filter(member =>
    Number(member.birthday_month) === currentMonth
  );

  const todayBirthdays = birthdays.filter(member =>
    Number(member.birthday_month) === currentMonth &&
    Number(member.birthday_day) === currentDay
  );

  if ($("monthCount")) {
    $("monthCount").textContent = monthBirthdays.length;
  }

  if ($("todayCount")) {
    $("todayCount").textContent = todayBirthdays.length;
  }

  const upcoming = getUpcomingBirthdays();

  if ($("upcomingCount")) {
    $("upcomingCount").textContent = upcoming.length;
  }

  if ($("todayDate")) {
    $("todayDate").textContent = today.toLocaleDateString(
      "en-IN",
      { day: "numeric", month: "long", year: "numeric" }
    );
  }

  renderUpcomingList();
  renderHomeWishes();
  renderCalendar();
}

function getUpcomingBirthdays() {
  return birthdays
    .map(member => {
      const month = Number(member.birthday_month);
      const day = Number(member.birthday_day);

      let next = new Date(today.getFullYear(), month - 1, day);

      if (
        next.getMonth() < today.getMonth() ||
        (
          next.getMonth() === today.getMonth() &&
          next.getDate() < today.getDate()
        )
      ) {
        next = new Date(today.getFullYear() + 1, month - 1, day);
      }

      return { ...member, nextBirthday: next };
    })
    .sort((a, b) => a.nextBirthday - b.nextBirthday)
    .slice(0, 10);
}

function renderUpcomingList() {
  const container = $("upcomingList");
  if (!container) return;

  const upcoming = getUpcomingBirthdays();

  if (!upcoming.length) {
    container.innerHTML =
      "<p>No birthdays shared yet. Add yours! 🎂</p>";
    return;
  }

  container.innerHTML = upcoming.map(member => `
    <div class="upcoming-item">
      <div>
        <strong>${escapeHTML(member.display_name)}</strong>
        <small>${formatDate(
          Number(member.birthday_month),
          Number(member.birthday_day)
        )}</small>
      </div>
      <span>🎂</span>
    </div>
  `).join("");
}

function renderHomeWishes() {
  const container = $("homeWishList");
  if (!container) return;

  const latest = wishes.slice(0, 3);

  if (!latest.length) {
    container.innerHTML = "<p>No wishes yet. Be the first! ❤️</p>";
    return;
  }

  container.innerHTML = latest.map(wish => `
    <div class="wish-item">
      <strong>${escapeHTML(wish.sender_name || "Friend")}</strong>
      <p>${escapeHTML(wish.message)}</p>
      <small>For ${escapeHTML(wish.recipient_name)}</small>
    </div>
  `).join("");
}


/* =========================================
   CALENDAR
   ========================================= */

function renderCalendar() {
  const grid = $("calendarGrid");
  if (!grid) return;

  const year = shownMonth.getFullYear();
  const month = shownMonth.getMonth();

  if ($("monthLabel")) {
    $("monthLabel").textContent =
      shownMonth.toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric"
      });
  }

  const firstDay = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();

  const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  let html = weekdays.map(day =>
    `<div class="calendar-day">${day}</div>`
  ).join("");

  for (let i = 0; i < firstDay; i++) {
    html += `<div class="calendar-date"></div>`;
  }

  for (let day = 1; day <= totalDays; day++) {
    const hasBirthday = birthdays.some(member =>
      Number(member.birthday_month) === month + 1 &&
      Number(member.birthday_day) === day
    );

    const isToday =
      year === today.getFullYear() &&
      month === today.getMonth() &&
      day === today.getDate();

    html += `
      <div class="calendar-date
        ${hasBirthday ? "has-birthday" : ""}
        ${isToday ? "today" : ""}">
        ${day}${hasBirthday ? " 🎂" : ""}
      </div>
    `;
  }

  grid.innerHTML = html;
}


/* =========================================
   MEMBERS PAGE
   ========================================= */

function renderMembersPage() {
  const container = $("contentBody");

  container.innerHTML = `
    <h3>Our Friendship Family ❤️</h3>
    <p>Members who have chosen to share their profiles.</p>

    <div class="members-grid">
      ${members.length ? members.map(member => `
        <article class="member-card">
          <h3>♡ ${escapeHTML(member.display_name)}</h3>
          <p>${escapeHTML(member.bio || "A member of our Lipi family ❤️")}</p>
          ${
            isValidMonthDay(
              Number(member.birthday_month),
              Number(member.birthday_day)
            )
            ? `<p>🎂 ${formatDate(
                Number(member.birthday_month),
                Number(member.birthday_day)
              )}</p>`
            : ""
          }
        </article>
      `).join("") : "<p>No public members yet.</p>"}
    </div>
  `;
}


/* =========================================
   BIRTHDAY PAGE
   ========================================= */

function renderBirthdayPage() {
  const container = $("contentBody");

  const ownBirthday = currentProfile || {};

  container.innerHTML = `
    <h3>My Birthday 🎂</h3>

    <p>Celebrate your special day with our friendship family.</p>

    <div class="auth-card">
      <label>Birthday Month</label>
      <select id="birthdayMonth">
        <option value="">Select month</option>
        ${Array.from({ length: 12 }, (_, i) => `
          <option value="${i + 1}"
            ${Number(ownBirthday.birthday_month) === i + 1 ? "selected" : ""}>
            ${new Date(2000, i, 1).toLocaleString("en", { month: "long" })}
          </option>
        `).join("")}
      </select>

      <label>Birthday Day</label>
      <input id="birthdayDay" type="number" min="1" max="31"
        value="${escapeHTML(ownBirthday.birthday_day || "")}"
        placeholder="Day">

      <button id="saveBirthdayBtn" type="button">Save Birthday ❤️</button>
    </div>
  `;

  $("saveBirthdayBtn").addEventListener("click", saveBirthday);
}

async function saveBirthday() {
  const month = Number($("birthdayMonth").value);
  const day = Number($("birthdayDay").value);

  if (!isValidMonthDay(month, day)) {
    showToast("Please enter a valid birthday.");
    return;
  }

  const { error } = await supabaseClient
    .from("profiles")
    .update({
      birthday_month: month,
      birthday_day: day
    })
    .eq("id", currentSession.user.id);

  if (error) {
    console.error(error);
    showToast("Could not save birthday.");
    return;
  }

  await loadProfile();
  await refreshData();
  showToast("Birthday saved! 🎂");
}


/* =========================================
   PROFILE PAGE
   ========================================= */

function renderProfilePage() {
  const profile = currentProfile || {};

  $("contentBody").innerHTML = `
    <h3>My Profile ♡</h3>

    <div class="auth-card">

      <label>Display Name</label>
      <input id="profileName" maxlength="80"
        value="${escapeHTML(profile.display_name || "")}">

      <label>About Me</label>
      <textarea id="profileBio" maxlength="500">${escapeHTML(profile.bio || "")}</textarea>

      <label>Birthday Month</label>
      <select id="profileMonth">
        <option value="">Select month</option>
        ${Array.from({ length: 12 }, (_, i) => `
          <option value="${i + 1}"
            ${Number(profile.birthday_month) === i + 1 ? "selected" : ""}>
            ${new Date(2000, i, 1).toLocaleString("en", { month: "long" })}
          </option>
        `).join("")}
      </select>

      <label>Birthday Day</label>
      <input id="profileDay" type="number" min="1" max="31"
        value="${escapeHTML(profile.birthday_day || "")}">

      <label>
        <input id="publicProfile" type="checkbox"
          ${profile.is_public ? "checked" : ""}>
        Show my profile in Members
      </label>

      <button id="saveProfileBtn" type="button">Save Profile ❤️</button>

      <hr>

      <button id="logoutBtn" type="button">Logout</button>

    </div>
  `;

  $("saveProfileBtn").addEventListener("click", saveProfile);
  $("logoutBtn").addEventListener("click", logoutMember);
}

async function saveProfile() {
  const name = $("profileName").value.trim();
  const bio = $("profileBio").value.trim();

  const monthValue = $("profileMonth").value;
  const dayValue = $("profileDay").value;

  let month = null;
  let day = null;

  if (monthValue || dayValue) {
    month = Number(monthValue);
    day = Number(dayValue);

    if (!isValidMonthDay(month, day)) {
      showToast("Please enter a valid birthday.");
      return;
    }
  }

  if (!name) {
    showToast("Please enter your display name.");
    return;
  }

  const { error } = await supabaseClient
    .from("profiles")
    .update({
      display_name: name,
      bio,
      birthday_month: month,
      birthday_day: day,
      is_public: $("publicProfile").checked
    })
    .eq("id", currentSession.user.id);

  if (error) {
    console.error(error);
    showToast("Profile update failed.");
    return;
  }

  await loadProfile();
  await refreshData();

  showToast("Profile updated! ❤️");
}


/* =========================================
   WISH WALL
   ========================================= */

function renderWishesPage() {
  const container = $("contentBody");

  container.innerHTML = `
    <h3>Birthday Wish Wall 💌</h3>

    <div class="auth-card">
      <label>For whom?</label>
      <input id="wishRecipient" maxlength="80"
        placeholder="Friend's name">

      <label>Your Wish</label>
      <textarea id="wishMessage" maxlength="1000"
        placeholder="Write your birthday wish..."></textarea>

      <button id="sendWishBtn" type="button">Send Wish ❤️</button>
    </div>

    <h3>Recent Wishes</h3>
    <div id="allWishes"></div>
  `;

  $("sendWishBtn").addEventListener("click", sendWish);

  renderAllWishes();
}

function renderAllWishes() {
  const container = $("allWishes");
  if (!container) return;

  if (!wishes.length) {
    container.innerHTML = "<p>No wishes yet.</p>";
    return;
  }

  container.innerHTML = wishes.map(wish => `
    <div class="wish-item">
      <strong>${escapeHTML(wish.sender_name || "Friend")}</strong>
      <p>${escapeHTML(wish.message)}</p>
      <small>For ${escapeHTML(wish.recipient_name)}</small>
    </div>
  `).join("");
}

async function sendWish() {
  const recipient = $("wishRecipient").value.trim();
  const message = $("wishMessage").value.trim();

  if (!recipient || !message) {
    showToast("Please complete both fields.");
    return;
  }

  const { error } = await supabaseClient
    .from("birthday_wishes")
    .insert({
      sender_id: currentSession.user.id,
      sender_name: currentProfile?.display_name || "Friend",
      recipient_name: recipient,
      message
    });

  if (error) {
    console.error(error);
    showToast("Could not send wish.");
    return;
  }

  await loadWishes();
  renderWishesPage();
  showToast("Your wish has been sent! 💌");
}


/* =========================================
   GROUP CHAT
   ========================================= */

async function loadChatMessages() {
  const container = $("chatMessages");
  if (!container) return;

  const { data, error } = await supabaseClient
    .from("chat_messages")
    .select("*")
    .order("created_at", { ascending: true })
    .limit(100);

  if (error) {
    console.error(error);
    container.innerHTML = "<p>Could not load messages.</p>";
    return;
  }

  container.innerHTML = (data || []).map(message => `
    <div class="chat-message">
      <strong>${escapeHTML(message.sender_name || "Friend")}</strong>
      ${escapeHTML(message.message)}
    </div>
  `).join("");

  container.scrollTop = container.scrollHeight;
}

function renderChatPage() {
  $("contentBody").innerHTML = `
    <h3>Our Group Chat 💬</h3>

    <div class="chat-layout">

      <div class="chat-box">
        <div class="chat-messages" id="chatMessages">
          Loading messages...
        </div>

        <form class="chat-form" id="chatForm">
          <input id="chatInput" maxlength="1000"
            placeholder="Write something..." required>
          <button type="submit">Send</button>
        </form>
      </div>

      <aside class="chat-members">
        <h3>Our Members ♡</h3>
        <div class="chat-members-list" id="chatMembersList">
          Loading members...
        </div>
      </aside>

    </div>
  `;

  $("chatForm").addEventListener("submit", sendChatMessage);

  loadChatMessages();
  renderChatMembers();
  startChatRealtime();
}

function renderChatMembers() {
  const container = $("chatMembersList");
  if (!container) return;

  container.innerHTML = members.length
    ? members.map(member =>
        `<div>♡ ${escapeHTML(member.display_name)}</div>`
      ).join("")
    : "<p>No public members.</p>";
}

async function sendChatMessage(event) {
  event.preventDefault();

  if (!requireLogin()) return;

  const input = $("chatInput");
  const message = input.value.trim();

  if (!message) return;

  const { error } = await supabaseClient
    .from("chat_messages")
    .insert({
      sender_id: currentSession.user.id,
      message
    });

  if (error) {
    console.error(error);
    showToast("Message could not be sent.");
    return;
  }

  input.value = "";
  await loadChatMessages();
}

function startChatRealtime() {
  if (chatChannel) {
    supabaseClient.removeChannel(chatChannel);
    chatChannel = null;
  }

  chatChannel = supabaseClient
    .channel("lipi-group-chat")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "chat_messages"
      },
      () => loadChatMessages()
    )
    .subscribe();
}


/* =========================================
   FLOATING CHAT
   ========================================= */

async function loadFloatingMessages() {
  const container = $("floatingChatMessages");
  if (!container || !currentSession) return;

  const { data, error } = await supabaseClient
    .from("chat_messages")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(30);

  if (error) return;

  container.innerHTML = (data || []).reverse().map(message => `
    <div class="chat-message">
      <strong>${escapeHTML(message.sender_name || "Friend")}</strong>
      ${escapeHTML(message.message)}
    </div>
  `).join("");

  container.scrollTop = container.scrollHeight;
}

async function sendFloatingMessage(event) {
  event.preventDefault();

  if (!requireLogin()) return;

  const input = $("floatingChatInput");
  const message = input.value.trim();

  if (!message) return;

  const { error } = await supabaseClient
    .from("chat_messages")
    .insert({
      sender_id: currentSession.user.id,
      message
    });

  if (error) {
    showToast("Could not send message.");
    return;
  }

  input.value = "";
  await loadFloatingMessages();
}

function startFloatingChatRealtime() {
  if (floatingChatChannel) {
    supabaseClient.removeChannel(floatingChatChannel);
    floatingChatChannel = null;
  }

  loadFloatingMessages();

  floatingChatChannel = supabaseClient
    .channel("lipi-floating-chat")
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "chat_messages"
      },
      () => loadFloatingMessages()
    )
    .subscribe();
}


/* =========================================
   AUTH PAGE
   ========================================= */

function openAuthPage(mode = "login") {
  document.body.classList.add("logged-out");

  const page = $("contentPage");
  page.classList.remove("hidden");

  $("contentTitle").textContent =
    mode === "signup" ? "Create Your Account ❤️" : "Welcome Back ❤️";

  $("contentBody").innerHTML = `
    <div class="auth-card">

      <h2>${mode === "signup" ? "Join Our Family" : "Member Login"}</h2>

      ${
        mode === "signup"
        ? `
          <form id="signupForm">
            <label>Your Name</label>
            <input id="signupName" maxlength="80" required>

            <label>Email</label>
            <input id="signupEmail" type="email" required>

            <label>Password</label>
            <input id="signupPassword" type="password"
              minlength="8" required>

            <label>Confirm Password</label>
            <input id="signupConfirm" type="password"
              minlength="8" required>

            <button type="submit">Create Account</button>
          </form>

          <p>Already a member?
            <button type="button" id="switchLogin">Login</button>
          </p>
        `
        : `
          <form id="loginForm">
            <label>Email</label>
            <input id="loginEmail" type="email" required>

            <label>Password</label>
            <input id="loginPassword" type="password" required>

            <button type="submit">Login ❤️</button>
          </form>

          <p>New here?
            <button type="button" id="switchSignup">Create Account</button>
          </p>
        `
      }

      <button type="button" id="backWelcomeBtn"
        class="back-welcome-btn">← Back to Welcome</button>

    </div>
  `;

  if (mode === "signup") {
    $("signupForm").addEventListener("submit", registerMember);
    $("switchLogin").addEventListener("click", () => openAuthPage("login"));
  } else {
    $("loginForm").addEventListener("submit", loginMember);
    $("switchSignup").addEventListener("click", () => openAuthPage("signup"));
  }

  $("backWelcomeBtn").addEventListener("click", () => {
    page.classList.add("hidden");
    document.body.classList.add("logged-out");
  });
}


/* =========================================
   REGISTER
   ========================================= */

async function registerMember(event) {
  event.preventDefault();

  if (isSigningUp) return;

  const name = $("signupName").value.trim();
  const email = $("signupEmail").value.trim();
  const password = $("signupPassword").value;
  const confirm = $("signupConfirm").value;

  if (!name || !email || !password) {
    showToast("Please complete all fields.");
    return;
  }

  if (password.length < 8) {
    showToast("Password must contain at least 8 characters.");
    return;
  }

  if (password !== confirm) {
    showToast("Passwords do not match.");
    return;
  }

  isSigningUp = true;

  try {
    const { data, error } = await supabaseClient.auth.signUp({
      email,
      password,
      options: {
        data: {
          display_name: name
        }
      }
    });

    if (error) throw error;

    if (data.session) {
      currentSession = data.session;
      updateAuthView();

      await loadProfile();
      await refreshData();
      await openPage("home");
      startFloatingChatRealtime();

      showToast("Welcome to our family! ❤️");
    } else {
      showToast("Account created. Please check your email if confirmation is enabled, then login.");
      openAuthPage("login");
    }

  } catch (error) {
    console.error(error);
    showToast(error.message || "Signup failed.");
  } finally {
    isSigningUp = false;
  }
}


/* =========================================
   LOGIN
   ========================================= */

async function loginMember(event) {
  event.preventDefault();

  const email = $("loginEmail").value.trim();
  const password = $("loginPassword").value;

  try {
    const { data, error } =
      await supabaseClient.auth.signInWithPassword({
        email,
        password
      });

    if (error) throw error;

    currentSession = data.session;
    updateAuthView();

    await loadProfile();
    await refreshData();
    await openPage("home");

    startFloatingChatRealtime();

    showToast("Welcome back! ❤️");

  } catch (error) {
    console.error(error);
    showToast(error.message || "Login failed.");
  }
}


/* =========================================
   LOGOUT
   ========================================= */

async function logoutMember() {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    showToast("Logout failed.");
    return;
  }

  currentSession = null;
  currentProfile = null;
  members = [];
  birthdays = [];
  wishes = [];

  if (chatChannel) {
    supabaseClient.removeChannel(chatChannel);
    chatChannel = null;
  }

  if (floatingChatChannel) {
    supabaseClient.removeChannel(floatingChatChannel);
    floatingChatChannel = null;
  }

  updateAuthView();

  if ($("contentPage")) {
    $("contentPage").classList.add("hidden");
  }

  showToast("You have logged out.");
}


/* =========================================
   STATIC PAGES
   ========================================= */

function renderFriendshipPage() {
  $("contentBody").innerHTML = `
    <h3>Friendship Corner ♡</h3>
    <div class="member-card">
      <h3>Friendship is a beautiful gift.</h3>
      <p>
        Every member is a part of our little world.
        Let us respect each other, support each other,
        and create beautiful memories together. ❤️
      </p>
    </div>
    <div class="member-card">
      <h3>Our Friendship Promise</h3>
      <p>Respect • Kindness • Trust • Happiness • Togetherness</p>
    </div>
  `;
}

function renderGuidePage() {
  $("contentBody").innerHTML = `
    <h3>How to Use Lipi 📖</h3>

    <div class="member-card">
      <h3>1. Create your account</h3>
      <p>Register using your name, email and password.</p>
    </div>

    <div class="member-card">
      <h3>2. Update your profile</h3>
      <p>Add your display name, birthday and a short bio.</p>
    </div>

    <div class="member-card">
      <h3>3. Choose your visibility</h3>
      <p>You can choose whether your profile appears in Members.</p>
    </div>

    <div class="member-card">
      <h3>4. Celebrate together</h3>
      <p>Share birthday wishes and enjoy our group chat.</p>
    </div>
  `;
}

function renderAboutPage() {
  $("contentBody").innerHTML = `
    <h3>About നമ്മുടെ ലോകം ❤️</h3>

    <div class="member-card">
      <h3>A Little World of Us</h3>
      <p>
        നമ്മുടെ ലോകം is a small friendship community
        created to celebrate birthdays, share wishes
        and make beautiful memories.
      </p>
      <p><strong>Hosted by Aadhi Dev</strong></p>
      <p>Together… Always… ♡</p>
    </div>
  `;
}

function renderContactPage() {
  $("contentBody").innerHTML = `
    <h3>Contact / Complaint 📩</h3>

    <div class="member-card">
      <p>
        If you have a problem or suggestion about our community,
        please contact the admin.
      </p>
      <p>
        This page is currently an information page.
        A private complaint submission system needs a separate
        Supabase table and access policies before it can be enabled.
      </p>
    </div>
  `;
}


/* =========================================
   PAGE NAVIGATION
   ========================================= */

async function openPage(pageName) {
  if (!currentSession && pageName !== "join") {
    openAuthPage("login");
    return;
  }

  if (!currentSession && pageName === "join") {
    openAuthPage("signup");
    return;
  }

  const page = $("contentPage");
  const title = $("contentTitle");
  const body = $("contentBody");

  page.classList.remove("hidden");

  document.querySelectorAll(".nav-link").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === pageName
    );
  });

  if (pageName === "home") {
    page.classList.add("hidden");
    return;
  }

  const pages = {
    calendar: {
      title: "Birthday Calendar 🎂",
      render: () => {
        body.innerHTML = `
          <h3>Our Birthday Calendar</h3>
          <div class="calendar-grid" id="calendarGrid"></div>
          <div class="month-controls">
            <button id="prevMonth" type="button">‹</button>
            <strong id="monthLabel"></strong>
            <button id="nextMonth" type="button">›</button>
          </div>
        `;

        $("prevMonth").addEventListener("click", () => {
          shownMonth.setMonth(shownMonth.getMonth() - 1);
          renderCalendar();
        });

        $("nextMonth").addEventListener("click", () => {
          shownMonth.setMonth(shownMonth.getMonth() + 1);
          renderCalendar();
        });

        renderCalendar();
      }
    },

    members: {
      title: "Our Members 👥",
      render: renderMembersPage
    },

    birthday: {
      title: "My Birthday 🎂",
      render: renderBirthdayPage
    },

    chat: {
      title: "Group Chat 💬",
      render: renderChatPage
    },

    wishes: {
      title: "Wish Wall 💌",
      render: renderWishesPage
    },

    friendship: {
      title: "Friendship Corner ♡",
      render: renderFriendshipPage
    },

    guide: {
      title: "How to Use Lipi 📖",
      render: renderGuidePage
    },

    join: {
      title: "My Profile ♡",
      render: renderProfilePage
    },

    contact: {
      title: "Contact / Complaint 📩",
      render: renderContactPage
    },

    about: {
      title: "About Us",
      render: renderAboutPage
    }
  };

  const selected = pages[pageName];

  if (!selected) {
    title.textContent = "Welcome";
    body.innerHTML = "<p>Page not found.</p>";
    return;
  }

  title.textContent = selected.title;
  selected.render();
}


/* =========================================
   NAVIGATION BUTTONS
   ========================================= */

document.querySelectorAll(".nav-link").forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});

document.querySelectorAll("[data-page]").forEach(button => {
  if (button.classList.contains("nav-link")) return;

  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});


/* =========================================
   MONTH BUTTONS
   ========================================= */

if ($("prevMonth")) {
  $("prevMonth").addEventListener("click", () => {
    shownMonth.setMonth(shownMonth.getMonth() - 1);
    renderCalendar();
  });
}

if ($("nextMonth")) {
  $("nextMonth").addEventListener("click", () => {
    shownMonth.setMonth(shownMonth.getMonth() + 1);
    renderCalendar();
  });
}


/* =========================================
   WELCOME BUTTONS
   ========================================= */

if ($("welcomeLoginBtn")) {
  $("welcomeLoginBtn").addEventListener("click", () => {
    openAuthPage("login");
  });
}

if ($("welcomeSignupBtn")) {
  $("welcomeSignupBtn").addEventListener("click", () => {
    openAuthPage("signup");
  });
}


/* =========================================
   FLOATING CHAT FORM
   ========================================= */

if ($("floatingChatForm")) {
  $("floatingChatForm").addEventListener(
    "submit",
    sendFloatingMessage
  );
}


/* =========================================
   AUTH STATE LISTENER
   ========================================= */

supabaseClient.auth.onAuthStateChange(
  async (event, session) => {
    currentSession = session;

    updateAuthView();

    if (session) {
      await loadProfile();
      await refreshData();

      if (!$("contentPage").classList.contains("hidden")) {
        await openPage("home");
      }

      startFloatingChatRealtime();

    } else {
      currentProfile = null;
      members = [];
      birthdays = [];
      wishes = [];
    }
  }
);


/* =========================================
   START APPLICATION
   ========================================= */

async function startLipi() {
  try {
    const { data, error } =
      await supabaseClient.auth.getSession();

    if (error) throw error;

    currentSession = data.session;

    updateAuthView();

    if (currentSession) {
      await loadProfile();
      await refreshData();
      await openPage("home");
      startFloatingChatRealtime();
    }

  } catch (error) {
    console.error("Startup error:", error);
    showToast("Could not connect. Please refresh.");
  }
}

startLipi();
// WELCOME LOGIN AND SIGNUP BUTTONS

document.addEventListener("DOMContentLoaded", function () {

  const loginBtn = document.getElementById("welcomeLoginBtn");
  const signupBtn = document.getElementById("welcomeSignupBtn");

  if (loginBtn) {
    loginBtn.addEventListener("click", function () {
      openAuthPage("login");
    });
  }

  if (signupBtn) {
    signupBtn.addEventListener("click", function () {
      openAuthPage("signup");
    });
  }

});
