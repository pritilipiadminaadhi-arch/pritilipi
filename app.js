
// =====================================
// LIPI - A LITTLE WORLD OF US ❤️
// SUPABASE MEMBER SYSTEM
// =====================================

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

const monthNames = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
];

const $ = id => document.getElementById(id);

// =====================================
// HELPERS
// =====================================

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  })[c]);
}

function showToast(message) {
  const t = $("toast");
  if (!t) return;

  t.textContent = message;
  t.classList.add("show");

  setTimeout(() => t.classList.remove("show"), 3000);
}

function requireLogin() {
  if (currentSession) return true;

  showToast("Please login to continue.");
  openPage("join");
  return false;
}

// =====================================
// AUTH VIEW
// =====================================

function updateAuthView() {
  const loggedIn = !!currentSession;

  document.body.classList.toggle("logged-out", !loggedIn);

  if (loggedIn) {
    document.body.classList.remove("auth-open");
  }

  document.querySelectorAll(".top-grid, .bottom-grid")
    .forEach(el => {
      el.classList.toggle("hidden", !loggedIn);
    });

  document.querySelectorAll(".nav-link").forEach(el => {
    el.classList.toggle("hidden", !loggedIn);
  });

  const chat = $("floatingChat");

  if (chat) {
    chat.classList.toggle("hidden", !loggedIn);
  }
}

// =====================================
// PROFILE
// =====================================

async function loadProfile() {
  if (!currentSession) {
    currentProfile = null;
    return;
  }

  const { data, error } = await supabaseClient
    .from("profiles")
    .select("*")
    .eq("id", currentSession.user.id)
    .maybeSingle();

  if (error) {
    console.error("Profile loading error:", error);
    showToast("Profile loading failed: " + error.message);
    return;
  }

  currentProfile = data;

  if (!currentProfile) {
    const name =
      currentSession.user.user_metadata?.display_name || "Lipi Member";

    const { error: insertError } = await supabaseClient
      .from("profiles")
      .insert({
        id: currentSession.user.id,
        display_name: name,
        is_public: false
      });

    if (insertError) {
      console.error("Profile creation error:", insertError);
      showToast("Profile creation failed: " + insertError.message);
      return;
    }

    const { data: newProfile, error: reloadError } =
      await supabaseClient
        .from("profiles")
        .select("*")
        .eq("id", currentSession.user.id)
        .maybeSingle();

    if (reloadError) {
      console.error(reloadError);
      showToast("Could not reload your profile.");
      return;
    }

    currentProfile = newProfile;
  }
}

// =====================================
// MEMBERS AND BIRTHDAYS
// =====================================

async function loadMembers() {
  if (!currentSession) {
    members = [];
    birthdays = [];
    return;
  }

  const { data, error } = await supabaseClient
    .from("profiles")
    .select("id,display_name,bio,birthday_month,birthday_day,is_public")
    .eq("is_public", true);

  if (error) {
    console.error(error);
    showToast("Members could not be loaded.");
    return;
  }

  members = data || [];

  birthdays = members.filter(member =>
    member.birthday_month && member.birthday_day
  );
}

// =====================================
// CALENDAR
// =====================================

function renderCalendar() {
  const label = $("monthLabel");
  const grid = $("calendarGrid");

  if (!label || !grid) return;

  label.textContent =
    `${monthNames[shownMonth.getMonth()]} ${shownMonth.getFullYear()}`;

  const first = new Date(
    shownMonth.getFullYear(),
    shownMonth.getMonth(),
    1
  ).getDay();

  const total = new Date(
    shownMonth.getFullYear(),
    shownMonth.getMonth() + 1,
    0
  ).getDate();

  const headings = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

  let html = headings.map(d =>
    `<div class="day-name">${d}</div>`
  ).join("");

  for (let i = 0; i < first; i++) {
    html += `<div class="day-cell empty"></div>`;
  }

  for (let day = 1; day <= total; day++) {
    const isToday =
      day === today.getDate() &&
      shownMonth.getMonth() === today.getMonth() &&
      shownMonth.getFullYear() === today.getFullYear();

    const hasBirthday = birthdays.some(b =>
      Number(b.birthday_day) === day &&
      Number(b.birthday_month) === shownMonth.getMonth() + 1
    );

    html += `
      <div class="day-cell ${isToday ? "today" : ""} ${hasBirthday ? "has-birthday" : ""}">
        ${day}
        ${hasBirthday ? "<span>🎂</span>" : ""}
      </div>
    `;
  }

  grid.innerHTML = html;
}

// =====================================
// STATISTICS
// =====================================

function renderStats() {
  const monthCount = birthdays.filter(b =>
    Number(b.birthday_month) === today.getMonth() + 1
  ).length;

  const startToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const upcoming = birthdays.map(b => {
    let date = new Date(
      today.getFullYear(),
      Number(b.birthday_month) - 1,
      Number(b.birthday_day)
    );

    if (date < startToday) {
      date = new Date(
        today.getFullYear() + 1,
        Number(b.birthday_month) - 1,
        Number(b.birthday_day)
      );
    }

    return { ...b, date };
  }).sort((a,b) => a.date - b.date);

  const todays = birthdays.filter(b =>
    Number(b.birthday_month) === today.getMonth() + 1 &&
    Number(b.birthday_day) === today.getDate()
  ).length;

  if ($("monthCount")) $("monthCount").textContent = monthCount;
  if ($("upcomingCount")) $("upcomingCount").textContent = upcoming.length;
  if ($("todayCount")) $("todayCount").textContent = todays;
  if ($("totalFriends")) $("totalFriends").textContent = members.length;

  if ($("todayDate")) {
    $("todayDate").textContent = today.toLocaleDateString("en-GB", {
      day:"numeric",
      month:"long"
    });
  }

  if ($("upcomingList")) {
    $("upcomingList").innerHTML = upcoming.length
      ? upcoming.slice(0, 4).map(b => {
          const diff = Math.ceil(
            (b.date - startToday) / 86400000
          );

          const name = b.display_name || "Lipi Member";

          return `
            <div class="upcoming-row">
              <div class="avatar">${escapeHTML(name.charAt(0))}</div>
              <strong>
                ${Number(b.birthday_day)}
                ${monthNames[Number(b.birthday_month)-1].slice(0,3)}
                — ${escapeHTML(name)}
              </strong>
              <span class="count-pill">
                ${diff === 0 ? "Today 🎂" : `${diff} days left`}
              </span>
            </div>
          `;
        }).join("")
      : "<p>No upcoming birthdays yet.</p>";
  }
}

// =====================================
// MEMBERS PAGE
// =====================================

function membersPageHTML() {
  if (!requireLogin()) return "";

  if (!members.length) {
    return "<p>No public members yet. Be the first to share your profile!</p>";
  }

  return `
    <p>Meet our Lipi family ❤️</p>
    <div class="member-grid">
      ${members.map(m => {
        const name = m.display_name || "Lipi Member";

        return `
          <div class="panel" style="padding:16px;margin-bottom:12px">
            <div class="avatar">${escapeHTML(name.charAt(0))}</div>
            <h3>${escapeHTML(name)}</h3>
            <p>${escapeHTML(m.bio || "A member of our Lipi family ❤️")}</p>
            ${m.birthday_day && m.birthday_month
              ? `<p>🎂 ${m.birthday_day} ${monthNames[Number(m.birthday_month)-1]}</p>`
              : ""}
          </div>
        `;
      }).join("")}
    </div>
  `;
}

// =====================================
// BIRTHDAY PAGE
// =====================================

function birthdayPageHTML() {
  if (!requireLogin()) return "";

  return `
    <div class="panel" style="padding:20px">
      <h3>My Birthday 🎂</h3>
      <p>Update your birthday details in your profile.</p>
      <button class="primary-btn" id="editBirthdayBtn" type="button">
        Edit My Birthday
      </button>
    </div>
  `;
}

// =====================================
// WISH WALL
// =====================================

async function loadWishes() {
  if (!currentSession) {
    wishes = [];
    return;
  }

  const { data, error } = await supabaseClient
    .from("birthday_wishes")
    .select("*")
    .order("created_at", { ascending:false })
    .limit(100);

  if (error) {
    console.error(error);
    showToast("Could not load wishes.");
    return;
  }

  wishes = data || [];
}

function wishesPageHTML() {
  if (!requireLogin()) return "";

  return `
    <div class="panel" style="padding:20px">
      <h3>Send a Birthday Wish ❤️</h3>

      <div class="form-row">
        <label>To whom?</label>
        <input id="wishRecipient" maxlength="60"
          placeholder="Member name (optional)">
      </div>

      <div class="form-row">
        <label>Your wish</label>
        <textarea id="wishText" rows="3" maxlength="1000"
          placeholder="Write a lovely birthday wish..."></textarea>
      </div>

      <button class="primary-btn" id="sendWish" type="button">
        Send Wish ❤️
      </button>
    </div>

    <h3>Our Wish Wall</h3>

    ${wishes.length ? wishes.map(w => `
      <div class="panel" style="padding:16px;margin:12px 0">
        <strong>${escapeHTML(w.sender_name)}</strong>
        ${w.recipient_name
          ? `<span> → ${escapeHTML(w.recipient_name)}</span>`
          : ""}
        <p>${escapeHTML(w.message)}</p>
        <small>${new Date(w.created_at).toLocaleString()}</small>
        ${w.sender_id === currentSession.user.id
          ? `<button class="delete-wish" data-id="${escapeHTML(w.id)}" type="button">Delete</button>`
          : ""}
      </div>
    `).join("") : "<p>No wishes yet. Start the love! ❤️</p>"}
  `;
}

async function sendWish() {
  if (!requireLogin()) return;

  if (!currentProfile?.display_name) {
    showToast("Please save your profile first.");
    openPage("join");
    return;
  }

  const message = $("wishText")?.value.trim();
  const recipient = $("wishRecipient")?.value.trim() || null;

  if (!message) {
    showToast("Please write your wish.");
    return;
  }

  const { error } = await supabaseClient
    .from("birthday_wishes")
    .insert({
      sender_id: currentSession.user.id,
      sender_name: currentProfile.display_name,
      recipient_name: recipient,
      message
    });

  if (error) {
    console.error(error);
    showToast("Wish could not be sent: " + error.message);
    return;
  }

  showToast("Your wish has been posted! ❤️");
  await loadWishes();
  await openPage("wishes");
}

async function deleteWish(id) {
  if (!requireLogin()) return;

  const { error } = await supabaseClient
    .from("birthday_wishes")
    .delete()
    .eq("id", id)
    .eq("sender_id", currentSession.user.id);

  if (error) {
    showToast(error.message);
    return;
  }

  await loadWishes();
  await openPage("wishes");
  showToast("Wish deleted.");
}

// =====================================
// GROUP CHAT
// =====================================

async function loadChatMessages() {
  if (!requireLogin()) return;

  const { data, error } = await supabaseClient
    .from("chat_messages")
    .select("id,sender_id,sender_name,message,created_at")
    .order("created_at", { ascending:true })
    .limit(100);

  if (error) {
    console.error(error);
    showToast("Chat could not be loaded.");
    return;
  }

  const box = $("chatMessages");
  if (!box) return;

  box.innerHTML = (data || []).map(m => `
    <div class="panel" style="padding:12px;margin:10px 0">
      <strong>${escapeHTML(m.sender_name || "Lipi Member")}</strong>
      <p>${escapeHTML(m.message)}</p>
      <small>${new Date(m.created_at).toLocaleString()}</small>
    </div>
  `).join("") || "<p>No messages yet. Say hello! ❤️</p>";

  box.scrollTop = box.scrollHeight;
}

function chatPageHTML() {
  if (!requireLogin()) return "";

  return `
    <div class="panel" style="padding:16px">
      <h3>Lipi Group Chat 💬</h3>
      <div id="chatMessages" style="max-height:400px;overflow-y:auto">
        Loading messages...
      </div>

      <form id="chatForm">
        <div class="form-row">
          <textarea id="chatText" rows="2" maxlength="1000"
            placeholder="Write a message..." required></textarea>
        </div>
        <button class="primary-btn" type="submit">Send Message</button>
      </form>
    </div>
  `;
}

async function sendChatMessage(event) {
  event.preventDefault();

  if (!requireLogin()) return;

  if (!currentProfile?.display_name) {
    showToast("Please save your profile first.");
    openPage("join");
    return;
  }

  const message = $("chatText")?.value.trim();

  if (!message) return;

  const { error } = await supabaseClient
    .from("chat_messages")
    .insert({
      sender_id: currentSession.user.id,
      message
    });

  if (error) {
    console.error(error);
    showToast("Message could not be sent: " + error.message);
    return;
  }

  $("chatText").value = "";
  await loadChatMessages();
}

function subscribeChat() {
  if (chatChannel) {
    supabaseClient.removeChannel(chatChannel);
    chatChannel = null;
  }

  if (!currentSession) return;

  chatChannel = supabaseClient
    .channel("lipi-chat-live")
    .on("postgres_changes", {
      event:"*",
      schema:"public",
      table:"chat_messages"
    }, () => loadChatMessages())
    .subscribe();
}

// =====================================
// JOIN / LOGIN PAGE
// =====================================

function joinPageHTML(mode = "signup") {
  if (currentSession) {
    return `
      <div class="panel" style="padding:20px">
        <h3>Welcome to Lipi ❤️</h3>
        <p>Manage your member profile.</p>

        <form id="profileForm">
          <div class="form-row">
            <label>Lipi / Pen Name</label>
            <input id="profileName" required maxlength="60"
              value="${escapeHTML(currentProfile?.display_name || "")}">
          </div>

          <div class="form-row">
            <label>About Me</label>
            <textarea id="profileBio" maxlength="500" rows="3">${escapeHTML(currentProfile?.bio || "")}</textarea>
          </div>

          <div class="form-row">
            <label>Birthday Month</label>
            <select id="birthdayMonth">
              <option value="">Select Month</option>
              ${monthNames.map((m,i) => `
                <option value="${i+1}"
                  ${Number(currentProfile?.birthday_month) === i+1 ? "selected" : ""}>
                  ${m}
                </option>
              `).join("")}
            </select>
          </div>

          <div class="form-row">
            <label>Birthday Date</label>
            <input type="number" id="birthdayDay" min="1" max="31"
              value="${currentProfile?.birthday_day || ""}">
          </div>

          <div class="form-row">
            <label>
              <input type="checkbox" id="publicProfile"
                ${currentProfile?.is_public ? "checked" : ""}>
              Allow my profile to be visible to signed-in members
            </label>
          </div>

          <button type="submit" class="primary-btn">Save My Profile ❤️</button>
        </form>

        <hr>
        <button class="primary-btn" id="logoutBtn" type="button">Logout</button>
      </div>
    `;
  }

  return `
    <div class="panel" style="padding:20px">

      <button type="button" class="back-welcome-btn" id="backWelcomeBtn">
        ← Back to Welcome
      </button>

      <h2>Join Our Lipi Family ❤️</h2>

      <div id="signupSection" class="${mode === "signup" ? "" : "hidden"}">
        <h3>Create Your Account</h3>

        <form id="signupForm">
          <div class="form-row">
            <label>Your Lipi / Pen Name</label>
            <input id="signupName" required maxlength="60"
              placeholder="Enter your Lipi name">
          </div>

          <div class="form-row">
            <label>Email Address</label>
            <input type="email" id="signupEmail" required
              placeholder="Enter your email">
          </div>

          <div class="form-row">
            <label>Create Password</label>
            <input type="password" id="signupPassword"
              minlength="8" required
              autocomplete="new-password"
              placeholder="Minimum 8 characters">
          </div>

          <div class="form-row">
            <label>Confirm Password</label>
            <input type="password" id="confirmPassword"
              minlength="8" required
              autocomplete="new-password"
              placeholder="Retype your password">
          </div>

          <button type="submit" class="primary-btn">
            Create Account ❤️
          </button>
        </form>
      </div>

      <div id="loginSection" class="${mode === "login" ? "" : "hidden"}">
        <hr>

        <h3 id="loginHeading">Already a Member?</h3>

        <form id="loginForm">
          <div class="form-row">
            <label>Email Address</label>
            <input type="email" id="loginEmail" required
              autocomplete="email">
          </div>

          <div class="form-row">
            <label>Password</label>
            <input type="password" id="loginPassword" required
              autocomplete="current-password">
          </div>

          <button type="submit" class="primary-btn">Login</button>
        </form>
      </div>
    </div>
  `;
}

// =====================================
// SIGN UP
// =====================================

async function registerMember(event) {
  event.preventDefault();

  const name = $("signupName")?.value.trim();
  const email = $("signupEmail")?.value.trim().toLowerCase();
  const password = $("signupPassword")?.value;
  const confirmPassword = $("confirmPassword")?.value;

  if (!name || !email || !password || !confirmPassword) {
    alert("Please fill all fields.");
    return;
  }

  if (name.length < 2) {
    alert("Please enter a valid Lipi name.");
    return;
  }

  if (password.length < 8) {
    alert("Password must contain at least 8 characters.");
    $("signupPassword")?.focus();
    return;
  }

  // Confirm password check
  if (password !== confirmPassword) {
    alert("Passwords do not match! Please retype your password. ❤️");
    $("confirmPassword")?.focus();
    return;
  }

  const button = $("signupForm")
    ?.querySelector('button[type="submit"]');

  try {
    if (button) {
      button.disabled = true;
      button.textContent = "Creating Account...";
    }

    isSigningUp = true;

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

    // Avoid automatic Home navigation during signup
    if (data.session) {
      const { error: signOutError } =
        await supabaseClient.auth.signOut();

      if (signOutError) throw signOutError;
    }

    currentSession = null;
    currentProfile = null;

    isSigningUp = false;

    updateAuthView();

    // Show Login form after successful signup
    $("signupSection")?.classList.add("hidden");
    $("loginSection")?.classList.remove("hidden");

    if ($("loginEmail")) {
      $("loginEmail").value = email;
    }

    if ($("loginHeading")) {
      $("loginHeading").textContent =
        "Account Created Successfully! Now Login ❤️";
    }

    if ($("loginPassword")) {
      $("loginPassword").value = "";
      $("loginPassword").focus();
    }

    alert(
  "📩 നമ്മുടെ ലോകത്തിലേക്ക് സ്വാഗതം! ❤️\n\n" +
  "നിങ്ങളുടെ Email വിലാസത്തിലേക്ക് സ്ഥിരീകരണ ലിങ്ക് അയച്ചിട്ടുണ്ട്.\n\n" +
  "Inbox അല്ലെങ്കിൽ Spam ഫോൾഡർ പരിശോധിച്ച് Email-ൽ ലഭിച്ച Confirm your email ലിങ്കിൽ ക്ലിക്ക് ചെയ്യുക.\n\n" +
  "സ്ഥിരീകരണം പൂർത്തിയായ ശേഷം നമ്മുടെ ലോകത്തിലേക്ക് Login ചെയ്യാം. 🥰"
);

    $("loginSection")?.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });

    if (!data.session) {
      showToast("Please confirm your email before logging in.");
    }

  } catch (error) {
    console.error("Signup Error:", error);

    isSigningUp = false;

    alert("Account creation failed: " + error.message);

  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = "Create Account ❤️";
    }
  }
}

// =====================================
// LOGIN
// =====================================


async function loginMember(event) {
  event.preventDefault();

  const email = $("loginEmail")?.value.trim().toLowerCase();
  const password = $("loginPassword")?.value;

  if (!email || !password) {
    showToast("Please enter your email and password.");
    return;
  }

  const button = $("loginForm")
    ?.querySelector('button[type="submit"]');

  try {
    if (button) {
      button.disabled = true;
      button.textContent = "Logging in...";
    }

    const { data, error } = await supabaseClient.auth
      .signInWithPassword({ email, password });

    if (error) throw error;

    currentSession = data.session;

    updateAuthView();

    // Dashboard തുറക്കുക
    await openPage("home");

    // Profile, members, wishes എന്നിവ load ചെയ്യുക
    await loadProfile();
    await refreshData();

    // Chat ആരംഭിക്കുക
    startFloatingChatRealtime();

    showToast("Welcome back to our world! ❤️");

  } catch (error) {
    console.error("Lipi Login Error:", error);
    showToast(error.message || "Login failed. Please try again.");

  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = "Login";
    }
  }
}

}

// =====================================
// SAVE PROFILE
// =====================================

async function saveProfile(event) {
  event.preventDefault();

  if (!requireLogin()) return;

  const name = $("profileName").value.trim();
  const bio = $("profileBio").value.trim();
  const month = $("birthdayMonth").value;
  const dayValue = $("birthdayDay").value;
  const day = dayValue ? Number(dayValue) : null;

  if (name.length < 2) {
    showToast("Please enter your Lipi name.");
    return;
  }

  if (day !== null) {
    if (!month || day < 1 || day > 31) {
      showToast("Enter a valid birthday month and date.");
      return;
    }

    const maxDay = new Date(2024, Number(month), 0).getDate();

    if (day > maxDay) {
      showToast("Invalid birthday date.");
      return;
    }
  }

  const button = event.submitter;

  if (button) button.disabled = true;

  try {
    const { error } = await supabaseClient
      .from("profiles")
      .upsert({
        id: currentSession.user.id,
        display_name: name,
        bio,
        birthday_month: month ? Number(month) : null,
        birthday_day: day,
        is_public: $("publicProfile").checked
      }, { onConflict:"id" });

    if (error) throw error;

    await loadProfile();
    await refreshData();
    await openPage("join");

    showToast("Profile saved! ❤️");

  } catch (error) {
    console.error(error);
    showToast("Profile save failed: " + error.message);

  } finally {
    if (button) button.disabled = false;
  }
}

// =====================================
// LOGOUT
// =====================================

async function logoutMember() {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    showToast(error.message);
    return;
  }

  if (chatChannel) {
    await supabaseClient.removeChannel(chatChannel);
    chatChannel = null;
  }

  if (floatingChatChannel) {
    await supabaseClient.removeChannel(floatingChatChannel);
    floatingChatChannel = null;
  }

  currentSession = null;
  currentProfile = null;
  members = [];
  birthdays = [];
  wishes = [];

  document.body.classList.remove("auth-open");

  updateAuthView();

  const content = $("contentPage");

  if (content) {
    content.classList.add("hidden");
  }

  showToast("Logged out.");
}

// =====================================
// GUIDE AND STATIC PAGES
// =====================================

const guideHTML = `
  <h3>Welcome to Lipi ❤️</h3>
  <p>നമ്മുടെ ചെറിയ സൗഹൃദലോകത്തിലേക്ക് സ്വാഗതം!</p>
  <h3>1. Create Your Profile</h3>
  <p>നിങ്ങളുടെ Lipi പേര്, ചെറിയ Bio, ജന്മദിനം എന്നിവ ചേർക്കുക.</p>
  <h3>2. Birthday Calendar</h3>
  <p>പൊതുവായി പങ്കുവെച്ച അംഗങ്ങളുടെ ജന്മദിനങ്ങൾ കാണാം.</p>
  <h3>3. Group Chat</h3>
  <p>അംഗങ്ങൾക്ക് പരസ്പരം സന്ദേശങ്ങൾ പങ്കുവെക്കാം.</p>
  <h3>4. Wish Wall</h3>
  <p>സുഹൃത്തുക്കൾക്ക് മനോഹരമായ ജന്മദിനാശംസകൾ നൽകാം.</p>
  <h3>5. Privacy</h3>
  <p>നിങ്ങളുടെ Profile Public ആക്കണോ എന്ന് നിങ്ങൾക്ക് തീരുമാനിക്കാം.</p>
  <p>സൗഹൃദവും ബഹുമാനവും കരുതലും നമ്മുടെ Lipi-യുടെ അടിസ്ഥാനം. ❤️</p>
`;

const pages = {
  calendar: [
    "Birthday Calendar",
    "<p>Explore birthdays of members who have chosen to share their profiles.</p>"
  ],

  friendship: [
    "Friendship Corner",
    "<h3>Our Story ❤️</h3><p>Different people, different stories, one lovely circle.</p><h3>Memory Book</h3><p>A place for friendship and happy memories.</p>"
  ],

  about: [
    "About Lipi",
    "<p><strong>Lipi — A Little World of Us ❤️</strong></p><p>A digital friendship community to remember birthdays, share kind wishes and celebrate friendship.</p>"
  ],

  guide: [
    "Lipi Guide",
    guideHTML
  ]
};

// =====================================
// REFRESH DATA
// =====================================

async function refreshData() {
  if (currentSession) {
    await loadMembers();
    await loadWishes();
  } else {
    members = [];
    birthdays = [];
    wishes = [];
  }

  renderCalendar();
  renderStats();
}

// =====================================
// PAGE NAVIGATION
// =====================================

async function openPage(page, authMode = "signup") {
  if (!currentSession) {
    if (page !== "join") page = "join";

    document.body.classList.add("auth-open");
  } else {
    document.body.classList.remove("auth-open");
  }

  const content = $("contentPage");

if (!content) {
  console.error("contentPage not found!");
  return;
}

content.classList.remove("hidden");

updateAuthView();

  document.querySelectorAll(".nav-link").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  const top = document.querySelector(".top-grid");
  const bottom = document.querySelector(".bottom-grid");

  if (page === "home" && currentSession) {
    content.classList.add("hidden");

    top?.classList.remove("hidden");
    bottom?.classList.remove("hidden");

    renderCalendar();
    renderStats();

    return;
  }

  top?.classList.add("hidden");
  bottom?.classList.add("hidden");

  content.classList.remove("hidden");

  const title = $("contentTitle");
  const body = $("contentBody");

  if (!title || !body) return;

  if (page === "join") {
    title.textContent = currentSession
      ? "My Lipi Profile ❤️"
      : "Welcome to Lipi ❤️";

    body.innerHTML = joinPageHTML(authMode);

    $("signupForm")?.addEventListener("submit", registerMember);
    $("loginForm")?.addEventListener("submit", loginMember);
    $("profileForm")?.addEventListener("submit", saveProfile);
    $("logoutBtn")?.addEventListener("click", logoutMember);

    $("backWelcomeBtn")?.addEventListener("click", () => {
      document.body.classList.remove("auth-open");
      content.classList.add("hidden");

      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    });
  }

  else if (page === "members") {
    if (!requireLogin()) return;

    title.textContent = "Our Members ❤️";

    await loadMembers();

    body.innerHTML = membersPageHTML();
  }

  else if (page === "birthday") {
    if (!requireLogin()) return;

    title.textContent = "My Birthday 🎂";
    body.innerHTML = birthdayPageHTML();

    $("editBirthdayBtn")?.addEventListener("click", () => {
      openPage("join");
    });
  }

  else if (page === "wishes") {
    if (!requireLogin()) return;

    title.textContent = "Birthday Wish Wall ❤️";

    await loadWishes();

    body.innerHTML = wishesPageHTML();

    $("sendWish")?.addEventListener("click", sendWish);

    document.querySelectorAll(".delete-wish").forEach(button => {
      button.addEventListener("click", () => {
        deleteWish(button.dataset.id);
      });
    });
  }

  else if (page === "chat") {
    if (!requireLogin()) return;

    title.textContent = "Lipi Group Chat 💬";
    body.innerHTML = chatPageHTML();

    await loadChatMessages();
    subscribeChat();

    $("chatForm")?.addEventListener("submit", sendChatMessage);
  }

  else if (page === "calendar") {
    if (!requireLogin()) return;

    title.textContent = pages.calendar[0];
    body.innerHTML = pages.calendar[1];

    renderCalendar();
  }

  else if (pages[page]) {
    if (!requireLogin()) return;

    title.textContent = pages[page][0];
    body.innerHTML = pages[page][1];
  }

  if (page !== "chat" && chatChannel) {
    await supabaseClient.removeChannel(chatChannel);
    chatChannel = null;
  }

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

// =====================================
// NAVIGATION EVENTS
// =====================================

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});

// =====================================
// CALENDAR BUTTONS
// =====================================

$("prevMonth")?.addEventListener("click", () => {
  if (!requireLogin()) return;

  shownMonth.setMonth(shownMonth.getMonth() - 1);

  renderCalendar();
});

$("nextMonth")?.addEventListener("click", () => {
  if (!requireLogin()) return;

  shownMonth.setMonth(shownMonth.getMonth() + 1);

  renderCalendar();
});

// =====================================
// AUTH SESSION
// =====================================

supabaseClient.auth.onAuthStateChange((_event, session) => {
  currentSession = session;

  if (isSigningUp) {
    updateAuthView();
    return;
  }

  setTimeout(async () => {
    updateAuthView();

    if (currentSession) {
      await loadProfile();
      await refreshData();
      await openPage("home");

      startFloatingChatRealtime();

    } else {
      currentProfile = null;
      members = [];
      birthdays = [];
      wishes = [];

      if (chatChannel) {
        await supabaseClient.removeChannel(chatChannel);
        chatChannel = null;
      }

      if (floatingChatChannel) {
        await supabaseClient.removeChannel(floatingChatChannel);
        floatingChatChannel = null;
      }

      document.body.classList.remove("auth-open");

      const content = $("contentPage");

      if (content) {
        content.classList.add("hidden");
      }

      updateAuthView();
    }
  }, 0);
});

// =====================================
// FLOATING CHAT
// =====================================

async function loadFloatingMessages() {
  if (!requireLogin()) return;

  const box = $("floatingChatMessages");

  if (!box) return;

  const { data, error } = await supabaseClient
    .from("chat_messages")
    .select("id,sender_id,sender_name,message,created_at")
    .order("created_at", { ascending:true })
    .limit(100);

  if (error) {
    box.innerHTML = "<p>Could not load messages.</p>";
    console.error(error);
    return;
  }

  box.innerHTML = (data || []).map(m => `
    <div style="padding:8px;margin-bottom:8px;background:#f5f0ff;border-radius:10px">
      <strong>${escapeHTML(m.sender_name || "Member")}</strong>
      <p style="margin:5px 0">${escapeHTML(m.message)}</p>
      <small>${new Date(m.created_at).toLocaleTimeString()}</small>
    </div>
  `).join("") || "<p>No messages yet. Say hello! ❤️</p>";

  box.scrollTop = box.scrollHeight;
}

async function sendFloatingMessage(event) {
  event.preventDefault();

  if (!requireLogin()) return;

  if (!currentProfile?.display_name) {
    showToast("Please save your profile first.");
    openPage("join");
    return;
  }

  const input = $("floatingChatInput");
  const message = input?.value.trim();

  if (!message) return;

  const { error } = await supabaseClient
    .from("chat_messages")
    .insert({
      sender_id: currentSession.user.id,
      message
    });

  if (error) {
    showToast(error.message);
    return;
  }

  input.value = "";

  await loadFloatingMessages();
}

function startFloatingChatRealtime() {
  if (floatingChatChannel || !currentSession) return;

  floatingChatChannel = supabaseClient
    .channel("lipi-floating-chat")
    .on("postgres_changes", {
      event:"*",
      schema:"public",
      table:"chat_messages"
    }, () => loadFloatingMessages())
    .subscribe();

  loadFloatingMessages();
}

function setupFloatingChat() {
  $("floatingChatForm")?.addEventListener(
    "submit",
    sendFloatingMessage
  );

  if (currentSession) {
    startFloatingChatRealtime();
  }
}

setupFloatingChat();

// =====================================

// =====================================
// WELCOME SCREEN BUTTONS
// =====================================

function openAuthPage(mode) {
  document.body.classList.add("logged-out", "auth-open");

  const content = $("contentPage");

  if (content) {
    content.classList.remove("hidden");
  }

  openPage("join", mode);
}

$("welcomeLoginBtn")?.addEventListener("click", (event) => {
  event.preventDefault();
  openAuthPage("login");
});

$("welcomeSignupBtn")?.addEventListener("click", (event) => {
  event.preventDefault();
  openAuthPage("signup");
});

// START LIPI
// =====================================
async function startLipi() {
  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    console.error(error);
    showToast("Could not check login status.");
  }

  currentSession = data?.session || null;

  updateAuthView();

  if (currentSession) {
    await loadProfile();
    await refreshData();
    await openPage("home");

    startFloatingChatRealtime();

  } else {
    document.body.classList.remove("auth-open");
    updateAuthView();
  }
}

startLipi();
