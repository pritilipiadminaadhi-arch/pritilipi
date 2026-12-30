
/* =========================================================
   നമ്മുടെ ലോകം — Complete Updated app.js
   Supabase client + Auth + Birthday Dashboard + Members
   Chat + Wish Wall + Profile + Contact
   ========================================================= */

const SUPABASE_URL = "https://ltxjukcecttytotxvuqy.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Dv9TCY5UOJhXwcJ675LjiQ_Cckjh6vM";

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

const $ = (id) => document.getElementById(id);

let session = null;
let profile = null;
let members = [];
let chatChannel = null;
let currentAdminRole = null;

// GAME ZONE
let currentGameType = "ludo";
let currentGameRoom = null;
let gameRealtimeChannel = null;
const ADMIN_CONTACT_EMAIL = "";

const pageNames = {
  home: "Home",
  calendar: "Birthday Calendar",
  members: "Members",
  chat: "Group Chat",
   games:"Game Zone",
   myWall: "My Wall",
  wishes: "Wish Wall",
  profile: "My Profile",
  contact: "Complaint / Contact"
};

const privacyFields = {
  showName: "show_name",
  showBirthDate: "show_birth_date",
  showLocation: "show_location",
  showBio: "show_bio",
  showInterests: "show_interests",
  showPratilipi: "show_pratilipi",
  showAvatar: "show_avatar",
  showCalendar: "show_calendar"
};

/* -------------------- ADMIN SYSTEM -------------------- */

async function loadAdminRole() {
  if (!session?.user?.id) {
    currentAdminRole = null;
    return;
  }

  const { data, error } = await db
    .from("admin_roles")
    .select("role")
    .eq("user_id", session.user.id)
    .maybeSingle();

  if (error) {
    console.error("Admin role check:", error);
    currentAdminRole = null;
    return;
  }

  currentAdminRole = data?.role || null;

  renderAdminPanel();
}

function isAdmin() {
  return currentAdminRole === "admin" ||
         currentAdminRole === "master";
}

function isMasterAdmin() {
  return currentAdminRole === "master";
}

function renderAdminPanel() {
  const box = $("adminPanel");
  if (!box) return;

  if (!isAdmin()) {
    box.innerHTML = "";
    box.classList.add("hidden");
    return;
  }

  box.classList.remove("hidden");

  box.innerHTML = `
    <div class="admin-panel-card">
      <h2>🛡️ Admin Control Panel</h2>

      <p>
        ${isMasterAdmin()
          ? "👑 MASTER ADMIN"
          : "🛡️ ADMIN"}
      </p>

      <h3>🗑️ Delete Controls</h3>
      <p>Group Chat, Member Wall Posts എന്നിവയിൽ
      Delete ബട്ടൺ ലഭ്യമാണ്.</p>

      ${isMasterAdmin() ? `
        <hr>
        <h3>👑 Master Admin — Manage Admins</h3>

        <form id="addAdminForm">
          <input
            type="email"
            id="newAdminEmail"
            placeholder="പുതിയ Admin-ന്റെ Gmail"
            required>
          <button type="submit">➕ Add Admin</button>
        </form>

        <form id="removeAdminForm">
          <input
            type="email"
            id="removeAdminEmail"
            placeholder="നീക്കം ചെയ്യേണ്ട Admin-ന്റെ Gmail"
            required>
          <button type="submit">➖ Remove Admin</button>
        </form>

        <div id="adminActionStatus"></div>
      ` : ""}
    </div>
  `;

  if (isMasterAdmin()) {
    $("addAdminForm")?.addEventListener("submit", addAdmin);
    $("removeAdminForm")?.addEventListener("submit", removeAdmin);
  }
}

async function addAdmin(event) {
  event.preventDefault();

  if (!isMasterAdmin()) return;

  const email = $("newAdminEmail")?.value.trim();
  if (!email) return;

  const { data, error } = await db.rpc("master_add_admin", {
    p_email: email
  });

  if (error) {
    toast("Admin ചേർക്കാനായില്ല: " + error.message);
    return;
  }

  toast(data || "Admin added successfully!");
  $("addAdminForm")?.reset();
}

async function removeAdmin(event) {
  event.preventDefault();

  if (!isMasterAdmin()) return;

  const email = $("removeAdminEmail")?.value.trim();
  if (!email) return;

  if (!confirm(email + " എന്ന Admin-ന്റെ അധികാരം നീക്കട്ടെയോ?")) {
    return;
  }

  const { data, error } = await db.rpc("master_remove_admin", {
    p_email: email
  });

  if (error) {
    toast("Admin നീക്കാനായില്ല: " + error.message);
    return;
  }

  toast(data || "Admin removed successfully!");
  $("removeAdminForm")?.reset();
}


/* -------------------- BASIC HELPERS -------------------- */

function safeText(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function safeUrl(value) {
  try {
    const url = new URL(String(value));
    if (url.protocol === "https:" || url.protocol === "http:") {
      return safeText(url.href);
    }
  } catch (error) {
    return "";
  }
  return "";
}

function defaultPrivacy() {
  return {
    show_name: true,
    show_birth_date: true,
    show_location: false,
    show_bio: true,
    show_interests: true,
    show_pratilipi: true,
    show_avatar: true,
    show_calendar: true
  };
}

function toast(message) {
  const el = $("toast");

  if (!el) {
    console.log(message);
    return;
  }

  el.textContent = message;
  el.classList.add("show");

  clearTimeout(toast.timer);

  toast.timer = setTimeout(() => {
    el.classList.remove("show");
  }, 2800);
}

function setText(id, value) {
  const el = $(id);
  if (el) el.textContent = value;
}

function setValue(id, value) {
  const el = $(id);
  if (el) el.value = value ?? "";
}

/* -------------------- AUTH SCREEN -------------------- */

function showAuth(mode) {
  document.body.classList.remove("logged-out");
  document.body.classList.add("auth-open");

  $("welcomeScreen")?.classList.add("hidden");
  $("appShell")?.classList.remove("hidden");

  document.querySelectorAll("#appShell .page").forEach(page => {
    page.classList.add("hidden");
  });

  $("authPage")?.classList.remove("hidden");

  $("signupSection")?.classList.toggle("hidden", mode !== "signup");
  $("loginSection")?.classList.toggle("hidden", mode !== "login");

  setText("authMessage", "");

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function showWelcome() {
  document.body.classList.add("logged-out");
  document.body.classList.remove("auth-open");

  $("authPage")?.classList.add("hidden");
  $("appShell")?.classList.add("hidden");
  $("welcomeScreen")?.classList.remove("hidden");

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function setLoggedInUI() {
  const loggedIn = !!session;

  document.body.classList.toggle("logged-out", !loggedIn);

  if (loggedIn) {
    document.body.classList.remove("auth-open");
  }

  $("welcomeScreen")?.classList.toggle("hidden", loggedIn);
  $("appShell")?.classList.toggle("hidden", !loggedIn);
  $("authPage")?.classList.add("hidden");

  if (loggedIn) {
    setText("userChip", "💙 " + (profile?.display_name || "Member"));
  }
}   
/* -------------------- NAVIGATION -------------------- */
/* -------------------- NAVIGATION -------------------- */

async function navigate(page) {
  if (!session) {
    showAuth("login");
    return;
  }

  document.body.classList.remove("auth-open", "logged-out");
  $("appShell")?.classList.remove("hidden");

  document.querySelectorAll("#appShell .page").forEach(el => {
    el.classList.add("hidden");
  });

  $(page + "Page")?.classList.remove("hidden");

  setText("pageHeading", pageNames[page] || page);

  document.querySelectorAll(".nav-link[data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === page);
  });

  try {
    if (page === "home") await refreshHome();
    if (page === "members") await loadMembers();
     if (page === "members") await loadIncomingRequests();
    if (page === "calendar") await loadBirthdays();
    if (page === "chat") await loadChat();
     if (page === "games") {
  resetGameZone();
}
    if (page === "wishes") await loadWishes();
     if (page === "myWall") await loadMyWall();
    if (page === "profile") await loadMyProfile();
    if (page === "contact") fillContactForm();
  } catch (error) {
    console.error("Navigation error:", error);
    toast("Page loading failed: " + error.message);
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* -------------------- PROFILE SETUP -------------------- */

async function ensureProfile(nameFromSignup) {
  if (!session?.user) return;

  const { data, error } = await db
    .from("profiles")
    .select("*")
    .eq("id", session.user.id)
    .maybeSingle();

  if (error) {
    console.error("Profile check error:", error);
    toast("Profile error: " + error.message);
    return;
  }

  if (data) {
    profile = data;
    return;
  }

  const name =
    nameFromSignup ||
    session.user.user_metadata?.display_name ||
    "Lipi Member";

  const { data: created, error: insertError } = await db
    .from("profiles")
    .insert({
      id: session.user.id,
      display_name: name,
      is_public: true,
      ...defaultPrivacy()
    })
    .select()
    .single();

  if (insertError) {
    console.error("Profile creation error:", insertError);
    toast("Profile setup failed: " + insertError.message);
    return;
  }

  profile = created;
}

/* -------------------- SIGN UP -------------------- */

async function registerMember(event) {
  event.preventDefault();

  const name = $("signupName")?.value.trim();
  const email = $("signupEmail")?.value.trim();
  const password = $("signupPassword")?.value;
  const confirmPassword = $("confirmPassword")?.value;

  if (!name || name.length < 2) {
    setText("authMessage", "Please enter your name.");
    return;
  }

  if (!email || !password) {
    setText("authMessage", "Please enter email and password.");
    return;
  }

  if (password.length < 6) {
    setText("authMessage", "Password must contain at least 6 characters.");
    return;
  }

  if (confirmPassword && password !== confirmPassword) {
    setText("authMessage", "Passwords do not match.");
    return;
  }

  setText("authMessage", "Creating account...");

  const { data, error } = await db.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: name }
    }
  });

  if (error) {
    setText("authMessage", error.message);
    return;
  }

  if (data.session) {
    session = data.session;

    await ensureProfile(name);
    setLoggedInUI();
    await navigate("home");

    toast("Account created. Welcome!");
  } else {
    setText(
      "authMessage",
      "Account created! Email confirmation ആവശ്യമായിരിക്കാം. Email verify ചെയ്ത ശേഷം Login ചെയ്യൂ."
    );

    setValue("loginEmail", email);
    $("signupForm")?.reset();
  }
}

/* -------------------- LOGIN -------------------- */

async function loginMember(event) {
  event.preventDefault();

  const email = $("loginEmail")?.value.trim();
  const password = $("loginPassword")?.value;

  setText("authMessage", "Logging in...");

  const { data, error } = await db.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    setText("authMessage", error.message);
    return;
  }

  session = data.session;
   
await ensureProfile();
await loadAdminRole();
setLoggedInUI();
await navigate("home");  
await showBirthdayCelebration();

toast("Welcome back!");
}
// AUTO LOGOUT AFTER 10 MINUTES OF INACTIVITY
let inactivityTimer;

function resetInactivityTimer() {
  clearTimeout(inactivityTimer);

  if (!session?.user) return;

  inactivityTimer = setTimeout(async () => {
    toast("10 മിനിറ്റായി പ്രവർത്തനമില്ല. സുരക്ഷയ്ക്കായി Logout ചെയ്തു.");
    await logout();
  }, 10 * 60 * 1000);
}

["mousemove", "mousedown", "keydown", "touchstart", "scroll", "click"]
  .forEach(eventName => {
    document.addEventListener(eventName, resetInactivityTimer);
  });

/* -------------------- LOGOUT -------------------- */

async function logout() {
  try {
    if (chatChannel) {
      await db.removeChannel(chatChannel);
      chatChannel = null;
    }

    await db.auth.signOut();

    session = null;
    profile = null;

    setLoggedInUI();
    showWelcome();

    toast("Logged out successfully.");
  } catch (error) {
    toast("Logout failed: " + error.message);
     birthdayCelebrationChecked = false;
  }
}

/* -------------------- HOME DASHBOARD -------------------- */

async function refreshHome() {
  if (!session) return;

  const results = await Promise.all([
    db.from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("is_public", true),

    db.from("birthday_wishes")
      .select("*", { count: "exact", head: true }),

    db.from("chat_messages")
      .select("*", { count: "exact", head: true })
  ]);

  const [membersResult, wishesResult, chatResult] = results;

  if (membersResult.error) console.error(membersResult.error);
  if (wishesResult.error) console.error(wishesResult.error);
  if (chatResult.error) console.error(chatResult.error);

  setText("memberCount", membersResult.count ?? 0);
  setText("wishCount", wishesResult.count ?? 0);
  setText("chatCount", chatResult.count ?? 0);

  await loadBirthdayDashboard();
}

/* -------------------- BIRTHDAY DASHBOARD -------------------- */


async function loadBirthdayDashboard() {
   loadUpcomingBirthdayCalendar();
  const box = $("todayBirthdays");
  if (!box || !session) return;

  box.innerHTML = `
    <p class="empty-state">🎂 Loading birthday members...</p>
  `;

  const { data, error } = await db
    .from("profiles")
    .select(`
      id,
      display_name,
      birthday_month,
      birthday_day,
      avatar_url,
      pratilipi_link,
      show_name,
      show_birth_date,
      show_avatar,
      show_pratilipi,
      is_public
    `)
    .eq("is_public", true)
    .eq("show_birth_date", true);

  if (error) {
    console.error("Birthday loading error:", error);
    box.innerHTML = `
      <p class="empty-state">
        Birthday information load ചെയ്യാനായില്ല.
      </p>
    `;
    return;
  }

  // Browser-ന്റെ local date അനുസരിച്ച് ഇന്നത്തെ ജന്മദിനം കണ്ടെത്തുന്നു
  const today = new Date();
  const todayMonth = today.getMonth() + 1;
  const todayDay = today.getDate();

  const birthdayMembers = (data || []).filter(person =>
    Number(person.birthday_month) === todayMonth &&
    Number(person.birthday_day) === todayDay
  );

  if (!birthdayMembers.length) {
    box.innerHTML = `
      <div class="no-birthday-today">
        <div class="no-birthday-icon">🎂</div>
        <h3>No Birthdays Today</h3>
        <p>ഇന്ന് ജന്മദിനങ്ങളില്ല. 💙</p>
      </div>
    `;
    return;
  }

  box.innerHTML = birthdayMembers.map(person => {
    const name = person.show_name
      ? safeText(person.display_name || "Member")
      : "Lipi Member";

    const photoUrl = person.show_avatar
      ? safeUrl(person.avatar_url)
      : "";

    const photo = photoUrl
      ? `
        <img
          class="birthday-member-photo"
          src="${photoUrl}"
          alt="${name}"
          loading="lazy"
          onerror="this.style.display='none';"
        >
      `
      : `<div class="birthday-photo-placeholder">👤</div>`;

    const profileButton = `
      <button
        type="button"
        class="birthday-view-profile"
        data-open-member="${safeText(person.id)}">
        📖 View Profile
      </button>
    `;

    const pratilipiButton =
      person.show_pratilipi && safeUrl(person.pratilipi_link)
        ? `
          <a
            class="birthday-pratilipi-link"
            href="${safeUrl(person.pratilipi_link)}"
            target="_blank"
            rel="noopener noreferrer">
            Pratilipi ↗
          </a>
        `
        : "";

    return `
      <article class="birthday-member-card">

        <div class="birthday-card-photo">
          ${photo}
          <span class="birthday-crown">👑</span>
        </div>

        <div class="birthday-card-details">

          <span class="birthday-star-badge">
            ⭐ BIRTHDAY STAR
          </span>

          <h3>${name} 💙</h3>

          <p class="birthday-happy-message">
            🎉 Happy Birthday! 🎉
          </p>

          <div class="birthday-card-actions">
            ${profileButton}
            ${pratilipiButton}
          </div>

          <button
            type="button"
            class="birthday-wish-toggle"
            data-wish-toggle="${safeText(person.id)}">
            💌 Send Birthday Wish
          </button>

          <form
            class="birthday-wish-form hidden"
            data-wish-form="${safeText(person.id)}"
            data-recipient-name="${name}">

            <textarea
              name="message"
              rows="3"
              maxlength="1000"
              placeholder="ഒരു മനോഹരമായ Birthday Wish എഴുതൂ..."
              required></textarea>

            <button type="submit">
              ❤️ Send Wish
            </button>
          </form>

        </div>

        <div class="birthday-card-cake">🎂</div>
        <span class="birthday-card-heart heart-one">💗</span>
        <span class="birthday-card-heart heart-two">✨</span>

      </article>
    `;
  }).join("");
}
async function loadUpcomingBirthdayCalendar() {
  const box = $("upcomingBirthdays");
  if (!box) return;

  box.innerHTML = `<p class="empty-state">🎂 Loading calendar...</p>`;

  const { data, error } = await db
    .from("profiles")
    .select(`
  id,
  display_name,
  birthday_month,
  birthday_day,
  show_name,
  pratilipi_link,
  show_pratilipi
`)
    .eq("is_public", true)
    .eq("show_birth_date", true);

  if (error) {
    box.innerHTML = `<p class="empty-state">ജന്മദിനങ്ങൾ ലോഡ് ചെയ്യാൻ കഴിഞ്ഞില്ല.</p>`;
    console.error(error);
    return;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const days = [];

  for (let i = 0; i < 30; i++) {
    const date = new Date(today);
    date.setDate(today.getDate() + i);

    const membersToday = (data || []).filter(person =>
      Number(person.birthday_month) === date.getMonth() + 1 &&
      Number(person.birthday_day) === date.getDate()
    );

    days.push({ date, members: membersToday });
  }

  let selectedDate = 0;

  function render() {
    const selected = days[selectedDate];
    const date = selected.date;

    box.innerHTML = `
      <div class="upcoming-calendar">
        <div class="upcoming-calendar-heading">
          <h3>📅 അടുത്ത 30 ദിവസങ്ങൾ</h3>
          <p>🎂 ജന്മദിനമുള്ള തീയതികൾ തിരഞ്ഞെടുക്കൂ</p>
        </div>

        <div class="upcoming-calendar-grid">
          ${days.map((day, index) => {
            const d = day.date;
            const hasBirthday = day.members.length > 0;

            return `
              <button type="button"
                class="upcoming-day ${hasBirthday ? "has-birthday" : ""} ${selectedDate === index ? "selected-day" : ""}"
                data-day-index="${index}">
                <small>${d.toLocaleDateString("en", { weekday: "short" })}</small>
                <strong>${d.getDate()}</strong>
                ${hasBirthday ? `<span>🎂 ${day.members.length}</span>` : ""}
              </button>
            `;
          }).join("")}
        </div>

        <div class="upcoming-selected-date">
          <h3>🎂 ${date.toLocaleDateString("en", {
            day: "numeric",
            month: "long",
            year: "numeric"
          })}</h3>

          ${selected.members.length
  ? selected.members.map(person => {
      const name = person.show_name === false
        ? "Lipi Member"
        : safeText(person.display_name || "Member");

      const link = person.show_pratilipi
        ? safeUrl(person.pratilipi_link)
        : "";

      const isToday = date.getMonth() === today.getMonth() &&
                      date.getDate() === today.getDate() &&
                      date.getFullYear() === today.getFullYear();

      return `
        <article class="birthday-member-card upcoming-star-card">

          <span class="birthday-star-badge">
            ⭐ BIRTHDAY STAR
          </span>

          <h3>${name} 💙</h3>

          <p class="birthday-happy-message">
            🎉 Happy Birthday! 🎉
          </p>

          <div class="birthday-card-actions">
            <button type="button"
              class="birthday-view-profile"
              data-open-member="${safeText(person.id)}">
              📖 View Profile
            </button>

            ${link ? `
              <a class="birthday-pratilipi-link"
                href="${link}"
                target="_blank"
                rel="noopener noreferrer">
                Pratilipi ↗
              </a>
            ` : ""}
          </div>

          ${isToday ? `
            <button type="button"
              class="birthday-wish-toggle"
              data-wish-toggle="${safeText(person.id)}">
              💌 Send Birthday Wish
            </button>
          ` : ""}

          <p>May all your dreams come true! 💗✨</p>
          <div class="birthday-card-cake">🎂</div>

        </article>
      `;
    }).join("")
  : `<p class="empty-state">ഈ ദിവസം ജന്മദിനങ്ങളില്ല 💙</p>`
}
        </div>
      </div>
    `;

    box.querySelectorAll("[data-day-index]").forEach(button => {
      button.addEventListener("click", () => {
        selectedDate = Number(button.dataset.dayIndex);
        render();
      });
    });
  }

  render();
}
let birthdayCelebrationChecked = false;

async function showBirthdayCelebration() {
  if (birthdayCelebrationChecked || !session) return;

  birthdayCelebrationChecked = true;

  const box = $("birthdayCelebration");
  const namesBox = $("birthdayCelebrationNames");

  if (!box || !namesBox) return;

  const now = new Date();
  const month = now.getMonth() + 1;
  const day = now.getDate();

  const { data, error } = await db
    .from("profiles")
    .select("display_name, birthday_month, birthday_day, show_name, show_birth_date, is_public")
    .eq("is_public", true)
    .eq("show_birth_date", true)
    .eq("birthday_month", month)
    .eq("birthday_day", day);

  if (error) {
    console.error("Birthday celebration error:", error);
    return;
  }

  if (!data || !data.length) return;

  namesBox.innerHTML = `
    <div class="birthday-celebration-names">
      ${data.map(person => `
        <h2>🎂 ${person.show_name
          ? safeText(person.display_name || "Member")
          : "A member"} 🎂</h2>
      `).join("")}
    </div>
  `;

  box.classList.remove("hidden");

  setTimeout(() => {
    box.classList.add("hidden");
  }, 10000);
}

/* =========================================
   MEMBER PROFILE + FRIEND REQUESTS
========================================= */

let currentWallMember = null;


async function openMemberWall(memberId) {
  if (!session?.user?.id || !memberId) return;

  const isMe = memberId === session.user.id;

  let person;

  if (isMe && profile) {
    person = profile;
  } else {
    const { data, error } = await db
      .from("profiles")
      .select("*")
      .eq("id", memberId)
      .eq("is_public", true)
      .maybeSingle();

    if (error || !data) {
      console.error("Profile error:", error);
      toast("Profile തുറക്കാൻ കഴിഞ്ഞില്ല: " + (error?.message || ""));
      return;
    }

    person = data;
  }

  currentWallMember = person;

  document.querySelectorAll("#appShell .page").forEach(el => {
    el.classList.add("hidden");
  });

  $("memberWallPage")?.classList.remove("hidden");
  setText("pageHeading", isMe ? "My Profile" : person.display_name || "Member");

  await renderMemberProfile();
  await loadMemberWallPosts();
}


async function renderMemberProfile() {
  const box = $("memberWallProfile");
  if (!box || !currentWallMember || !session?.user?.id) return;

  const person = currentWallMember;
  const myId = session.user.id;
  const isMe = person.id === myId;

  const [friendResult, sentResult, receivedResult] = await Promise.all([
    db.from("friendships")
      .select("id")
      .eq("user_one", [myId, person.id].sort()[0])
      .eq("user_two", [myId, person.id].sort()[1])
      .maybeSingle(),

    db.from("friend_requests")
      .select("id,status")
      .eq("sender_id", myId)
      .eq("receiver_id", person.id)
      .maybeSingle(),

    db.from("friend_requests")
      .select("id,status")
      .eq("sender_id", person.id)
      .eq("receiver_id", myId)
      .maybeSingle()
  ]);

  const friendship = friendResult.data;
  const sentRequest = sentResult.data;
  const receivedRequest = receivedResult.data;
  const isFriend = !!friendship;
  const canViewWall = isFriend || isMe;

  const name = person.show_name
    ? safeText(person.display_name || "Member")
    : "Lipi Member";

  const avatar = person.show_avatar ? safeUrl(person.avatar_url) : "";
  const bio = person.show_bio ? safeText(person.bio || "") : "";
  const pratilipi = person.show_pratilipi
    ? safeUrl(person.pratilipi_link)
    : "";

  let action = "";

  if (isMe) {
    action = `<span class="friend-status">💙 My Profile</span>`;
  } else if (isFriend) {
    action = `<span class="friend-status">💙 Friends</span>`;
  } else if (receivedRequest?.status === "pending") {
    action = `
      <button class="btn primary" id="acceptFriendBtn">Accept Request ❤️</button>
      <button class="btn secondary" id="rejectFriendBtn">Reject</button>`;
  } else if (sentRequest?.status === "pending") {
    action = `<span class="friend-status">⏳ Request Sent</span>`;
  } else {
    action = `
      <button class="btn primary" id="sendFriendRequestBtn">
        ➕ Add Friend
      </button>`;
  }

  box.innerHTML = `
    <div class="member-profile-card">
      <div class="member-profile-cover">
        <h2>💙 നമ്മുടെ ലോകം</h2>
      </div>
      <div class="member-profile-info">
        ${avatar
          ? `<img class="member-profile-avatar" src="${avatar}" alt="Profile photo">`
          : `<div class="member-profile-avatar">👤</div>`}
        <div class="member-profile-name">${name}</div>
        ${bio ? `<p class="member-profile-bio">${bio}</p>` : ""}
        ${pratilipi
          ? `<p><a href="${pratilipi}" target="_blank" rel="noopener noreferrer">📖 Pratilipi Profile ↗</a></p>`
          : ""}
        <div class="member-profile-actions">${action}</div>
      </div>
    </div>
  `;

  $("memberWallPostFormBox")?.classList.toggle("hidden", !canViewWall);
  $("memberWallWishFormBox")?.classList.add("hidden");
  $("memberWallPosts")?.classList.toggle("hidden", !canViewWall);

  $("sendFriendRequestBtn")?.addEventListener("click", sendFriendRequest);
  $("acceptFriendBtn")?.addEventListener("click", () => respondFriendRequest("accepted"));
  $("rejectFriendBtn")?.addEventListener("click", () => respondFriendRequest("rejected"));
}

async function sendFriendRequest() {
  if (!currentWallMember || !session) return;

  const { error } = await db
    .from("friend_requests")
    .insert({
      sender_id: session.user.id,
      receiver_id: currentWallMember.id,
      status: "pending"
    });

  if (error) {
    toast("Request അയയ്ക്കാൻ കഴിഞ്ഞില്ല: " + error.message);
    return;
  }

  toast("Friend Request അയച്ചു! ❤️");
  await renderMemberProfile();
}

async function respondFriendRequest(status) {
  if (!currentWallMember || !session) return;

  const { data: request, error: findError } = await db
    .from("friend_requests")
    .select("id")
    .eq("sender_id", currentWallMember.id)
    .eq("receiver_id", session.user.id)
    .eq("status", "pending")
    .maybeSingle();

  if (findError || !request) {
    toast("Pending request കണ്ടെത്താനായില്ല.");
    return;
  }

  const { error } = await db
    .from("friend_requests")
    .update({ status })
    .eq("id", request.id);

  if (error) {
    toast("Update failed: " + error.message);
    return;
  }

  toast(status === "accepted"
    ? "ഇപ്പോൾ നിങ്ങൾ Friends ആണ്! 💙"
    : "Request rejected.");

  await renderMemberProfile();
  await loadMemberWallPosts();
}

async function loadMemberWallPosts() {
  const box = $("memberWallPosts");
  if (!box || !currentWallMember) return;

  box.innerHTML = '<p class="empty-state">Loading posts...</p>';

  const { data, error } = await db
    .from("member_wall_posts")
    .select("*")
    .eq("profile_id", currentWallMember.id)
    .order("created_at", { ascending: false });

  if (error) {
    box.textContent = "Posts load ചെയ്യാനായില്ല: " + error.message;
    return;
  }

  box.innerHTML = (data || []).map(post => `
    ${isAdmin() ? `
  <button
    type="button"
    data-delete-wall-post="${safeText(post.id)}">
    🗑️ Delete
  </button>
` : ""}
    <article class="member-wall-post">
      <small class="muted">
        ${new Date(post.created_at).toLocaleString()}
      </small>

      <p>${safeText(post.message)}</p>

      ${post.image_url
        ? `<img src="${safeUrl(post.image_url)}" alt="Wall photo">`
        : ""}

      ${isAdmin() ? `
        <button
          type="button"
          data-delete-wall-post="${safeText(post.id)}">
          🗑️ Delete
        </button>
      ` : ""}
    ${isAdmin() ? `
  <button
    type="button"
    data-delete-wall-post="${safeText(post.id)}">
    🗑️ Delete
  </button>
` : ""}
    </article>
  `).join("") ||
    '<p class="empty-state">ഇതുവരെ Wall Posts ഒന്നുമില്ല. 💙</p>';  
}

async function postMemberWall(event) {
  event.preventDefault();

  if (!session?.user?.id || !currentWallMember) return;

  const message = $("memberWallPostMessage")?.value.trim();

  if (!message) {
    toast("ഒരു സന്ദേശം എഴുതൂ.");
    return;
  }

  const { error } = await db
    .from("member_wall_posts")
    .insert({
      author_id: session.user.id,
      profile_id: currentWallMember.id,
      message
    });

  if (error) {
    toast("Post ചെയ്യാനായില്ല: " + error.message);
    return;
  }

  $("memberWallPostForm")?.reset();
  toast("Wall-ൽ Post ചെയ്തു! ❤️");
  await loadMemberWallPosts();
}


async function loadFriends() {
  const box = $("friendsList");
  if (!box || !session?.user?.id) return;

  box.innerHTML = '<p class="empty-state">Loading friends...</p>';

  const myId = session.user.id;

  const { data, error } = await db
    .from("friendships")
    .select("user_one,user_two")
    .or(`user_one.eq.${myId},user_two.eq.${myId}`);

  if (error) {
    box.textContent = error.message;
    return;
  }

  const friendIds = (data || []).map(row =>
    row.user_one === myId ? row.user_two : row.user_one
  );

  if (!friendIds.length) {
    box.innerHTML = '<p class="empty-state">ഇതുവരെ Friends ഇല്ല. ❤️</p>';
    return;
  }

  const { data: people, error: peopleError } = await db
  .from("profiles")
  .select("id,display_name,show_name")
  .in("id", friendIds);
  if (peopleError) {
    box.textContent = peopleError.message;
    return;
  }

  box.innerHTML = (people || []).map(person => `
    <article class="friend-request-card">
      <strong>${person.show_name
        ? safeText(person.display_name || "Member")
        : "Lipi Member"}</strong>
      <button class="btn secondary"
        data-open-friend="${safeText(person.id)}">
        View Profile
      </button>
    </article>
  `).join("");

  box.querySelectorAll("[data-open-friend]").forEach(button => {
    button.addEventListener("click", () =>
      openMemberWall(button.dataset.openFriend)
    );
  });
}
async function postMyWallPost(event) {
  event.preventDefault();

  if (!session?.user?.id) {
    toast("Please login first.");
    return;
  }

  const message = $("myWallPostMessage")?.value.trim();

  if (!message) {
    toast("ഒരു സന്ദേശം എഴുതൂ.");
    return;
  }

  const { error } = await db
    .from("member_wall_posts")
    .insert({
      author_id: session.user.id,
      profile_id: session.user.id,
      message: message
    });

  if (error) {
    console.error("My Wall post error:", error);
    toast("Post ചെയ്യാനായില്ല: " + error.message);
    return;
  }

  $("myWallPostForm")?.reset();
  toast("My Wall-ൽ Post ചെയ്തു! ❤️");

  if (typeof loadMyWall === "function") {
    await loadMyWall();
  }
}
async function loadIncomingRequests() {
  const box = $("incomingRequestsList");
  if (!box || !session?.user?.id) return;

  const { data: requests, error } = await db
    .from("friend_requests")
    .select("id,sender_id,created_at")
    .eq("receiver_id", session.user.id)
    .eq("status", "pending")
    .order("created_at", { ascending: false });

  if (error) {
    box.textContent = "Requests load ചെയ്യാനായില്ല: " + error.message;
    return;
  }

  setText("requestCount", requests?.length || 0);

  if (!requests?.length) {
    box.innerHTML = '<p class="empty-state">പുതിയ Requests ഇല്ല. 💙</p>';
    return;
  }

  const ids = requests.map(r => r.sender_id);

  const { data: people, error: peopleError } = await db
    .from("profiles")
    .select("id,display_name,show_name")
    .in("id", ids);

  if (peopleError) {
    box.textContent = peopleError.message;
    return;
  }

  box.innerHTML = requests.map(request => {
    const person = people?.find(p => p.id === request.sender_id);
    const name = person?.show_name
      ? safeText(person.display_name || "Member")
      : "Lipi Member";

    return `
      <article class="friend-request-card">
        <strong>💙 ${name}</strong>
        <button class="btn primary"
          data-accept-request="${safeText(request.id)}">Accept</button>
        <button class="btn secondary"
          data-reject-request="${safeText(request.id)}">Reject</button>
      </article>
    `;
  }).join("");
}

   /* -------------------- MY WALL -------------------- */

async function loadMyWall() {
  if (!session?.user?.id) return;

  const myId = session.user.id;

  const postsBox = $("myWallPosts");
  const wishesBox = $("myWallWishes");
  const notificationsBox = $("myWallNotifications");
  const incomingBox = $("myWallIncomingRequests");
  const sentBox = $("myWallSentRequests");

  if (postsBox) postsBox.innerHTML = "Loading posts...";
  if (wishesBox) wishesBox.innerHTML = "Loading wishes...";
  if (notificationsBox) notificationsBox.innerHTML = "Loading...";
  if (incomingBox) incomingBox.innerHTML = "Loading...";
  if (sentBox) sentBox.innerHTML = "Loading...";

  const [postsResult, wishesResult, incomingResult, sentResult] =
    await Promise.all([
      db.from("member_wall_posts")
        .select("*")
        .eq("profile_id", myId)
        .order("created_at", { ascending: false }),

      db.from("birthday_wishes")
        .select("*")
        .eq("recipient_id", myId)
        .order("created_at", { ascending: false }),

      db.from("friend_requests")
        .select("id,sender_id,created_at")
        .eq("receiver_id", myId)
        .eq("status", "pending")
        .order("created_at", { ascending: false }),

      db.from("friend_requests")
        .select("id,receiver_id,created_at")
        .eq("sender_id", myId)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
    ]);

  if (postsResult.error) {
    postsBox.textContent = "Posts load ചെയ്യാനായില്ല: " + postsResult.error.message;
  } else {
    postsBox.innerHTML = (postsResult.data || []).map(post => `
      <article class="member-wall-post">
        <small class="muted">
          ${post.created_at ? new Date(post.created_at).toLocaleString() : ""}
        </small>
        <p>${safeText(post.message)}</p>
      </article>
    `).join("") ||
      '<p class="empty-state">ഇതുവരെ പോസ്റ്റുകളില്ല. ആദ്യ പോസ്റ്റ് എഴുതൂ! 💙</p>';
  }

  if (wishesResult.error) {
    wishesBox.textContent = "Wishes load ചെയ്യാനായില്ല: " + wishesResult.error.message;
  } else {
    wishesBox.innerHTML = (wishesResult.data || []).map(wish => `
      <article class="wish-card">
        <strong>🎁 ${safeText(wish.sender_name || "Member")}</strong>
        <p>${safeText(wish.message)}</p>
        <small class="muted">
          ${wish.created_at ? new Date(wish.created_at).toLocaleString() : ""}
        </small>
      </article>
    `).join("") ||
      '<p class="empty-state">ഇതുവരെ Birthday Wishes ലഭിച്ചിട്ടില്ല. 💙</p>';
  }

  const incoming = incomingResult.data || [];
  const sent = sentResult.data || [];

  if (incomingResult.error) {
    incomingBox.textContent = incomingResult.error.message;
    notificationsBox.textContent = incomingResult.error.message;
  } else {
    setText("requestCount", incoming.length);

    notificationsBox.innerHTML = incoming.length
      ? `<p>🔔 നിങ്ങൾക്ക് ${incoming.length} പുതിയ Friend Request ഉണ്ട്!</p>`
      : '<p class="empty-state">പുതിയ Notifications ഇല്ല. 💙</p>';

    if (incoming.length) {
      const senderIds = incoming.map(r => r.sender_id);

      const { data: people, error: peopleError } = await db
        .from("profiles")
        .select("id,display_name,show_name")
        .in("id", senderIds);

      if (peopleError) {
        incomingBox.textContent = peopleError.message;
      } else {
        incomingBox.innerHTML = incoming.map(request => {
          const person = people?.find(p => p.id === request.sender_id);
          const name = person?.show_name
            ? safeText(person.display_name || "Member")
            : "Lipi Member";

          return `
            <article class="friend-request-card">
              <strong>💙 ${name}</strong>
              <button class="btn primary"
                data-mywall-accept="${safeText(request.id)}">Accept</button>
              <button class="btn secondary"
                data-mywall-reject="${safeText(request.id)}">Reject</button>
            </article>
          `;
        }).join("");
      }
    } else {
      incomingBox.innerHTML =
        '<p class="empty-state">Received Requests ഇല്ല. 💙</p>';
    }
  }

  if (sentResult.error) {
    sentBox.textContent = sentResult.error.message;
  } else if (!sent.length) {
    sentBox.innerHTML =
      '<p class="empty-state">നിങ്ങൾ അയച്ച Pending Requests ഇല്ല.</p>';
  } else {
    const receiverIds = sent.map(r => r.receiver_id);

    const { data: people, error: peopleError } = await db
      .from("profiles")
      .select("id,display_name,show_name")
      .in("id", receiverIds);

    if (peopleError) {
      sentBox.textContent = peopleError.message;
    } else {
      sentBox.innerHTML = sent.map(request => {
        const person = people?.find(p => p.id === request.receiver_id);
        const name = person?.show_name
          ? safeText(person.display_name || "Member")
          : "Lipi Member";

        return `
          <article class="friend-request-card">
            <strong>${name}</strong>
            <span class="friend-status">⏳ Request Sent</span>
          </article>
        `;
      }).join("");
    }
  }
// LOAD ACCEPTED FRIENDS IN MY WALL
const friendsBox = $("friendsList");

if (friendsBox) {
  const { data: friendships, error: friendsError } = await db
    .from("friendships")
    .select("user_one,user_two")
    .or(`user_one.eq.${myId},user_two.eq.${myId}`);

  if (friendsError) {
    friendsBox.textContent = friendsError.message;
  } else {
    const friendIds = (friendships || []).map(row =>
      row.user_one === myId ? row.user_two : row.user_one
    );

    if (!friendIds.length) {
      friendsBox.innerHTML =
        '<p class="empty-state">ഇതുവരെ Friends ഇല്ല. ❤️</p>';
    } else {
      const { data: people, error: peopleError } = await db
        .from("profiles")
        .select("id,display_name,show_name")
        .in("id", friendIds);

      if (peopleError) {
        friendsBox.textContent = peopleError.message;
      } else {
        friendsBox.innerHTML = (people || []).map(person => `
          <article class="friend-request-card">
            <strong>💙 ${
              person.show_name
                ? safeText(person.display_name || "Member")
                : "Lipi Member"
            }</strong>
            <button class="btn secondary"
              data-open-friend="${safeText(person.id)}">
              View Profile
            </button>
          </article>
        `).join("") ||
          '<p class="empty-state">ഇതുവരെ Friends ഇല്ല. ❤️</p>';

        friendsBox.querySelectorAll("[data-open-friend]").forEach(button => {
          button.addEventListener("click", () =>
            openMemberWall(button.dataset.openFriend)
          );
        });
      }
    }
  }
}
}


async function postMyWallPost(event) {
  event.preventDefault();

  if (!session?.user?.id) return;

  const message = $("myWallPostMessage")?.value.trim();

  if (!message) {
    toast("ഒരു സന്ദേശം എഴുതൂ.");
    return;
  }

  const { error } = await db
    .from("member_wall_posts")
    .insert({
      author_id: session.user.id,
      profile_id: session.user.id,
      message
    });

  if (error) {
    toast("Post ചെയ്യാനായില്ല: " + error.message);
    return;
  }

  $("myWallPostForm")?.reset();
  toast("നിങ്ങളുടെ Wall-ൽ Post ചെയ്തു! ❤️");
  await loadMyWall();
}
async function cancelFriendRequest(requestId) {
  if (!session?.user?.id) return;

  const { data, error } = await db
    .from("friend_requests")
    .update({ status: "cancelled" })
    .eq("id", requestId)
    .eq("sender_id", session.user.id)
    .eq("status", "pending")
    .select("id");

  if (error) {
    toast("Cancel ചെയ്യാനായില്ല: " + error.message);
    return;
  }

  if (!data?.length) {
    toast("Request Cancel ചെയ്യാൻ കഴിഞ്ഞില്ല.");
    return;
  }

  toast("Friend Request Cancel ചെയ്തു. 💙");

  await loadMyWall();
  await loadIncomingRequests();

  if (currentWallMember) {
    await renderMemberProfile();
  }
}

async function updateIncomingRequest(requestId, status) {
  if (!session?.user?.id) return;

  const { error } = await db
    .from("friend_requests")
    .update({ status })
    .eq("id", requestId)
    .eq("receiver_id", session.user.id)
    .eq("status", "pending");

  if (error) {
    toast("Request update ആയില്ല: " + error.message);
    return;
  }

  toast(status === "accepted"
    ? "Friend Request Accepted! 💙"
    : "Request Rejected.");

  await loadIncomingRequests();
  await loadFriends();
   if (!$("myWallPage")?.classList.contains("hidden")) {
  await loadMyWall();
}
}

/* -------------------- MEMBERS -------------------- */


async function loadMembers() {
  const box = $("membersList");
  if (!box) return;

  box.innerHTML = '<p class="empty-state">Loading members...</p>';

  const { data, error } = await db
    .from("profiles")
    .select("*")
    .eq("is_public", true)
    .limit(200);

  if (error) {
    box.textContent = error.message;
    console.error("Members error:", error);
    return;
  }

  members = data || [];

  box.innerHTML = members.length
    ? members.map(memberCard).join("")
    : '<p class="empty-state">No public members yet.</p>';

  box.querySelectorAll("[data-open-member]").forEach(card => {
    card.addEventListener("click", (event) => {
      if (event.target.closest("a, button")) return;
      openMemberWall(card.dataset.openMember);
    });
  });
}
async function loadWishRecipients() {
  const select = $("wishRecipient");
  if (!select) return;

  select.innerHTML =
    '<option value="">ഒരു Member-നെ തിരഞ്ഞെടുക്കുക</option>';

  const { data, error } = await db
    .from("profiles")
    .select("id,display_name,show_name")
    .eq("is_public", true)
    .order("display_name");

  if (error) {
    console.error("Wish recipients error:", error);
    toast("Members ലോഡ് ചെയ്യാനായില്ല.");
    return;
  }

  select.innerHTML += (data || []).map(person => {
    const name = person.show_name === false
      ? "Lipi Member"
      : (person.display_name || "Member");

    return `
      <option value="${safeText(person.id)}">
        ${safeText(name)}
      </option>
    `;
  }).join("");
}

function memberCard(member) {
  const photoUrl = member.show_avatar
    ? safeUrl(member.avatar_url)
    : "";

  const photo = photoUrl
    ? `<img src="${photoUrl}" alt="Profile photo">`
    : "";

  const name = member.show_name === true
    ? safeText(member.display_name || "Member")
    : "Lipi Member";

  const bits = [];

  if (
    member.show_birth_date &&
    member.birthday_month &&
    member.birthday_day
  ) {
    bits.push(
      "🎂 " +
      String(member.birthday_day).padStart(2, "0") +
      "/" +
      String(member.birthday_month).padStart(2, "0")
    );
  }

  if (member.show_location && member.location) {
    bits.push("📍 " + safeText(member.location));
  }

  if (member.show_bio && member.bio) {
    bits.push(safeText(member.bio));
  }

  if (member.show_interests && member.interests) {
    bits.push("♡ " + safeText(member.interests));
  }

  const pratilipiUrl = member.show_pratilipi
    ? safeUrl(member.pratilipi_link)
    : "";

  const pratilipiLink = pratilipiUrl
    ? `<p><a href="${pratilipiUrl}" target="_blank" rel="noopener noreferrer">Pratilipi Profile ↗</a></p>`
    : "";

  return `
    <article class="member-card"
  data-open-member="${safeText(member.id)}"
  style="cursor:pointer">
      ${photo}
      <h4>${name}</h4>
      ${bits.map(bit => `<p>${bit}</p>`).join("")}
      ${pratilipiLink}
    </article>
  `;
}


/* -------------------- BIRTHDAY CALENDAR -------------------- */

let calendarMonth = new Date().getMonth();
let calendarYear = new Date().getFullYear();
let calendarBirthdays = [];

async function loadBirthdays() {
  const box = $("birthdayList");
  if (!box) return;

  box.innerHTML = '<p class="empty-state">Loading birthdays...</p>';

  const { data, error } = await db
    .from("profiles")
    .select("id,display_name,birthday_month,birthday_day,show_name,show_birth_date,show_calendar,is_public")
    .eq("is_public", true)
    .eq("show_calendar", true)
    .eq("show_birth_date", true);

  if (error) {
    console.error("Birthday load error:", error);
    box.textContent = "Birthday list load ചെയ്യാനായില്ല: " + error.message;
    return;
  }

  calendarBirthdays = (data || []).filter(person => {
    const month = Number(person.birthday_month);
    const day = Number(person.birthday_day);

    if (!Number.isInteger(month) || !Number.isInteger(day)) return false;

    const date = new Date(2024, month - 1, day);

    return month >= 1 && month <= 12 &&
      day >= 1 && day <= 31 &&
      date.getMonth() === month - 1 &&
      date.getDate() === day;
  });

  renderBirthdayCalendar();
}

function renderBirthdayCalendar() {
  const grid = $("calendarGrid");
  const listBox = $("birthdayList");
  const label = $("monthLabel");

  if (!grid || !listBox || !label) return;

  const monthName = new Date(calendarYear, calendarMonth)
    .toLocaleString("en", { month: "long" });

  label.textContent = `🎂 ${monthName} ${calendarYear}`;

  const firstDay = new Date(calendarYear, calendarMonth, 1).getDay();
  const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();

  const today = new Date();
  const isCurrentMonth =
    today.getMonth() === calendarMonth &&
    today.getFullYear() === calendarYear;

  const headings = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  let html = headings.map(day =>
    `<div class="day-name">${day}</div>`
  ).join("");

  for (let i = 0; i < firstDay; i++) {
    html += `<div class="day-cell empty"></div>`;
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const birthdays = calendarBirthdays.filter(person =>
      Number(person.birthday_month) === calendarMonth + 1 &&
      Number(person.birthday_day) === day
    );

    const classes = [
      "day-cell",
      isCurrentMonth && day === today.getDate() ? "today" : "",
      birthdays.length ? "has-birthday" : ""
    ].filter(Boolean).join(" ");

    html += `
      <div class="${classes}">
        <span>${day}</span>
        ${birthdays.length
          ? `<small>🎂 ${birthdays.length}</small>`
          : ""}
      </div>
    `;
  }

  grid.innerHTML = html;

  const monthBirthdays = calendarBirthdays
    .filter(person => Number(person.birthday_month) === calendarMonth + 1)
    .sort((a, b) => Number(a.birthday_day) - Number(b.birthday_day));

  listBox.innerHTML = monthBirthdays.map(person => `
    <article class="birthday-side-item">
      <strong>${person.show_name
        ? safeText(person.display_name || "Member")
        : "Lipi Member"}</strong>
      <span>🎂 ${String(person.birthday_day).padStart(2, "0")}/${String(person.birthday_month).padStart(2, "0")}</span>
    </article>
  `).join("") ||
    '<p class="empty-state">ഈ മാസത്തിൽ ജന്മദിനങ്ങളില്ല. 💙</p>';
}

function changeCalendarMonth(amount) {
  calendarMonth += amount;

  if (calendarMonth < 0) {
    calendarMonth = 11;
    calendarYear--;
  }

  if (calendarMonth > 11) {
    calendarMonth = 0;
    calendarYear++;
  }

  renderBirthdayCalendar();
}

/* -------------------- PROFILE LOAD -------------------- */

async function loadMyProfile() {
  if (!session?.user?.id) return;

  const { data, error } = await db
    .from("profiles")
    .select("*")
    .eq("id", session.user.id)
    .maybeSingle();

  if (error) {
    console.error("Profile load error:", error);
    toast("Profile load failed: " + error.message);
    return;
  }

  if (!data) {
    await ensureProfile();
    return;
  }

  profile = data;

  setValue("displayName", data.display_name);
  setValue("birthdayMonth", data.birthday_month);
  setValue("birthdayDay", data.birthday_day);
  setValue("bio", data.bio);
setValue("pratilipiLink", data.pratilipi_link);

if ($("showPratilipi")) {
  $("showPratilipi").checked = data.show_pratilipi ?? true;
}
  if ($("showProfile")) {
    $("showProfile").checked = data.is_public ?? true;
  }

  Object.entries(privacyFields).forEach(([id, column]) => {
    const checkbox = $(id);
    if (checkbox) {
      checkbox.checked = data[column] === true;
    }
  });

  setText("userChip", "💙 " + (data.display_name || "Member"));
   setText("userChip", "💙 " + (data.display_name || "Member"));
}

/* -------------------- PROFILE SAVE -------------------- */

async function saveProfile(event) {
  event.preventDefault();

  if (!session?.user?.id) {
    toast("Please login first.");
    return;
  }

  try {
    const name = $("displayName")?.value.trim() || "";
    const monthValue = $("birthdayMonth")?.value || "";
    const dayValue = $("birthdayDay")?.value || "";
    const month = monthValue ? Number(monthValue) : null;
    const day = dayValue ? Number(dayValue) : null;

    if (name.length < 2) {
      toast("Please enter your name.");
      return;
    }

    if (month !== null && (!Number.isInteger(month) || month < 1 || month > 12)) {
      toast("Please select a valid birthday month.");
      return;
    }

    if (day !== null && (!Number.isInteger(day) || day < 1 || day > 31)) {
      toast("Please enter a valid birthday day.");
      return;
    }

    if ((month === null) !== (day === null)) {
      toast("Please select both birthday month and day.");
      return;
    }

    if (month !== null) {
      const testDate = new Date(2024, month - 1, day);

      if (
        testDate.getMonth() !== month - 1 ||
        testDate.getDate() !== day
      ) {
        toast("Please enter a valid birthday.");
        return;
      }
    }
const row = {
  id: session.user.id,
  display_name: name,
  birthday_month: month,
  birthday_day: day,
  bio: $("bio")?.value.trim() || null,
  pratilipi_link: safeUrl($("pratilipiLink")?.value.trim()) || null,
  is_public: $("showProfile")?.checked ?? true,
  show_pratilipi: $("showPratilipi")?.checked ?? false
};
     // Preserve and save privacy settings when those controls exist.
    Object.entries(privacyFields).forEach(([id, column]) => {
      const checkbox = $(id);

      if (checkbox) {
        row[column] = checkbox.checked;
      } else if (profile && profile[column] !== undefined) {
        row[column] = profile[column];
      } else {
        row[column] = defaultPrivacy()[column];
      }
    });

    const { data, error } = await db
      .from("profiles")
      .upsert(row, { onConflict: "id" })
      .select()
      .single();

    if (error) throw error;

    profile = data;

    setText("userChip", "💙 " + data.display_name);

    toast("Profile saved successfully! ❤️");

    await refreshHome();

  } catch (error) {
    console.error("Profile save error:", error);
    toast("Save failed: " + error.message);
  }
}


/* -------------------- GROUP CHAT -------------------- */

let typingTimer = null;
let typingHideTimer = null;

async function sendTypingStatus() {
  if (!chatChannel || !session?.user?.id) return;

  await chatChannel.send({
    type: "broadcast",
    event: "typing",
    payload: {
      user_id: session.user.id,
      name: profile?.display_name || "Member"
    }
  });
}

function showChatTyping(name) {
  const indicator = $("chatTypingIndicator");
  if (!indicator) return;

  indicator.textContent = `✍️ ${name} is typing...`;
  indicator.classList.remove("hidden");

  clearTimeout(typingHideTimer);

  typingHideTimer = setTimeout(() => {
    indicator.classList.add("hidden");
  }, 2500);
}

async function loadChat() {
  const box = $("chatMessages");
  if (!box) return;

  box.innerHTML = '<p class="empty-state">Loading messages...</p>';

  const { data, error } = await db
    .from("chat_messages")
    .select("*")
    .order("created_at", { ascending: true })
    .limit(150);

  if (error) {
    box.textContent = error.message;
    return;
  }

  if (chatChannel) {
    await db.removeChannel(chatChannel);
    chatChannel = null;
  }

  renderChat(data || []);

  chatChannel = db.channel("lipi-chat-live")
    .on("postgres_changes", {
      event: "INSERT",
      schema: "public",
      table: "chat_messages"
    }, () => {
      const popup = $("floatingChatPanel");

if (
  (popup && !popup.classList.contains("hidden")) ||
  ($("chatPage") && !$("chatPage").classList.contains("hidden"))
) {
  loadChatMessagesOnly();
}
    })
    .on("broadcast", { event: "typing" }, ({ payload }) => {
      if (!payload || payload.user_id === session?.user?.id) return;
      showChatTyping(payload.name || "Someone");
    })
    .subscribe();
}

async function loadChatMessagesOnly() {
  const { data, error } = await db
    .from("chat_messages")
    .select("*")
    .order("created_at", { ascending: true })
    .limit(150);

  if (error) {
    console.error("Chat refresh error:", error);
    return;
  }

  renderChat(data || []);
}


function renderChat(rows) {
  const containers = [
    $("chatMessages"),
    $("floatingChatMessages")
  ].filter(Boolean);

  containers.forEach(box => {
    box.innerHTML = (rows || []).map(message => {
      const isMine = message.sender_id === session?.user?.id;

      return `
        <div class="chat-bubble ${isMine ? "my-message" : "other-message"}">
          <small class="chat-sender">
            ${safeText(message.sender_name || "Member")}
            · ${message.created_at
              ? new Date(message.created_at).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit"
                })
              : ""}
          </small>

          <p>${safeText(message.message)}</p>

          ${isAdmin() ? `
            <button
              type="button"
              class="admin-delete-chat"
              data-delete-chat="${safeText(message.id)}">
              🗑️ Delete
            </button>
          ` : ""}
        </div>
      `;
    }).join("") || `
      <p class="empty-state">No messages yet. Start the conversation! 💙</p>
    `;

    box.scrollTop = box.scrollHeight;
  });

  const mainBox = $("chatMessages");
  if (mainBox) {
    let typingBox = $("chatTypingIndicator");

    if (!typingBox) {
      typingBox = document.createElement("div");
      typingBox.id = "chatTypingIndicator";
      typingBox.className = "typing-indicator hidden";
    }

    mainBox.appendChild(typingBox);
  }
}


async function sendChat(event) {
  event.preventDefault();

  if (!session?.user?.id) {
    toast("Please login first.");
    return;
  }

  const input = event.target.querySelector(
    'input[type="text"], textarea'
  );

  const message = input?.value.trim();

  if (!message) return;

  const { error } = await db
    .from("chat_messages")
    .insert({
      sender_id: session.user.id,
      sender_name: profile?.display_name || "Member",
      message
    });

  if (error) {
    toast("Message failed: " + error.message);
    return;
  }

  event.target.reset();
  await loadChatMessagesOnly();
}

/* -------------------- WISH WALL -------------------- */

async function loadWishes() {
  await loadWishRecipients();
   const box = $("wishList");
  if (!box) return;

  box.innerHTML = '<p class="empty-state">Loading wishes...</p>';

  const { data, error } = await db
    .from("birthday_wishes")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    box.textContent = error.message;
    return;
  }

  box.innerHTML = (data || []).map(wish => `
    <article class="wish-card">
      <strong>🎁 ${safeText(wish.recipient_name || "Someone special")}</strong>
      <p>${safeText(wish.message)}</p>
      <small class="muted">
        From ${safeText(wish.sender_name || "Member")}
        · ${wish.created_at ? new Date(wish.created_at).toLocaleDateString() : ""}
      </small>
    </article>
  `).join("") ||
    '<p class="empty-state">No wishes yet. Be the first to share one! 💙</p>';
}
async function postBirthdayWish(event) {
  event.preventDefault();

  if (!session?.user?.id) {
    toast("Please login first.");
    return;
  }

  const form = event.target;
  const recipientId = form.dataset.wishForm;
  const recipientName = form.dataset.recipientName;
  const message = form.querySelector('textarea[name="message"]')?.value.trim();

  if (!recipientId || !message) {
    toast("Please write your birthday wish.");
    return;
  }

  const { error } = await db
    .from("birthday_wishes")
    .insert({
      sender_id: session.user.id,
      sender_name: profile?.display_name || "Member",
      recipient_id: recipientId,
      recipient_name: recipientName,
      message: message
    });

  if (error) {
    console.error("Birthday wish error:", error);
    toast("Wish അയയ്ക്കാൻ കഴിഞ്ഞില്ല: " + error.message);
    return;
  }

  form.reset();
  form.classList.add("hidden");

  toast("Birthday Wish അയച്ചു! ❤️");

  await loadWishes();
  await refreshHome();
}
async function postWish(event) {
  event.preventDefault();

  if (!session?.user?.id) {
    toast("Please login first.");
    return;
  }

  const recipientId = $("wishRecipient")?.value;
  const recipientName =
    $("wishRecipient")?.selectedOptions[0]?.textContent.trim();

  const message = $("wishMessage")?.value.trim();

  if (!recipientId || !message) {
    toast("Member-നെ തിരഞ്ഞെടുക്കുകയും ആശംസ എഴുതുകയും ചെയ്യുക.");
    return;
  }

  const { error } = await db
    .from("birthday_wishes")
    .insert({
      sender_id: session.user.id,
      sender_name: profile?.display_name || "Member",
      recipient_id: recipientId,
      recipient_name: recipientName,
      message
    });

  if (error) {
    console.error("Wish error:", error);
    toast("Wish could not be posted: " + error.message);
    return;
  }

  $("wishForm")?.reset();

  toast("Wish posted! ❤️");

  await loadWishes();
  await refreshHome();
}

/* -------------------- CONTACT FORM -------------------- */

function fillContactForm() {
  setValue("contactName", profile?.display_name || "");
  setValue("contactEmail", session?.user?.email || "");

  const hint = $("contactEmailHint");

  if (hint) {
    hint.textContent = ADMIN_CONTACT_EMAIL ||
      "Admin email not configured yet.";
  }
}

async function submitContactMessage(event) {
  event.preventDefault();

  if (!session?.user?.id) {
    toast("Please login first.");
    return;
  }

  const status = $("contactStatus");

  if (status) status.textContent = "Sending...";

  const payload = {
    sender_id: session.user.id,
    sender_name: $("contactName")?.value.trim() || "",
    sender_email: $("contactEmail")?.value.trim() || "",
    category: $("contactCategory")?.value || "General",
    message: $("contactMessage")?.value.trim() || ""
  };

  if (!payload.message) {
    if (status) status.textContent = "Please enter your message.";
    return;
  }

  const { error } = await db
    .from("contact_messages")
    .insert(payload);

  if (error) {
    if (status) {
      status.textContent = "Message could not be sent: " + error.message;
    }
    return;
  }

  $("contactForm")?.reset();
  fillContactForm();

  if (status) {
    status.textContent = "Your message has been submitted. Thank you!";
  }
}
// =========================
// GAME ZONE FUNCTIONS
// =========================

function resetGameZone() {
  const lobby = $("gameLobby");
  const roomArea = $("gameRoomArea");

  lobby?.classList.add("hidden");
  roomArea?.classList.add("hidden");

  currentGameRoom = null;
}

function selectGame(game) {
  if (game !== "ludo" && game !== "snake") return;

  currentGameType = game;

  const lobby = $("gameLobby");
  const title = $("selectedGameTitle");
  const status = $("gameStatus");

  if (!session?.user?.id) {
    toast("Game കളിക്കാൻ ആദ്യം Login ചെയ്യുക.");
    return;
  }

  if (title) {
    title.textContent =
      game === "ludo" ? "🎲 Ludo Room" : "🐍 Snake & Ladder Room";
  }

  if (status) status.textContent = "";

  lobby?.classList.remove("hidden");
  $("gameRoomArea")?.classList.add("hidden");
}

async function createGameRoom() {
  if (!session?.user?.id) {
    toast("ആദ്യം Login ചെയ്യുക.");
    return;
  }

  const status = $("gameStatus");
  if (status) status.textContent = "Room സൃഷ്ടിക്കുന്നു...";

  const { data, error } = await db.rpc("create_game_room", {
    p_game_type: currentGameType,
    p_max_players: 4
  });

  if (error) {
    console.error("Create game room:", error);
    if (status) status.textContent = error.message;
    return;
  }

  const room = Array.isArray(data) ? data[0] : data;

  if (!room?.room_id) {
    if (status) status.textContent = "Room സൃഷ്ടിക്കാനായില്ല.";
    return;
  }

  await openGameRoom(room.room_id, room.room_code);
}

async function joinGameRoom(event) {
  event.preventDefault();

  if (!session?.user?.id) {
    toast("ആദ്യം Login ചെയ്യുക.");
    return;
  }

  const code = $("gameRoomCode")?.value.trim().toUpperCase();

  if (!code) {
    toast("Room Code നൽകുക.");
    return;
  }

  const status = $("gameStatus");
  if (status) status.textContent = "Room-ൽ ചേരുന്നു...";

  const { data, error } = await db.rpc("join_game_room", {
    p_room_code: code
  });

  if (error) {
    console.error("Join game room:", error);
    if (status) status.textContent = error.message;
    return;
  }

  const room = Array.isArray(data) ? data[0] : data;

  if (!room?.room_id) {
    if (status) status.textContent = "Room-ൽ ചേരാനായില്ല.";
    return;
  }

  await openGameRoom(room.room_id, room.room_code);
}

async function quickMatchGame() {
  if (!session?.user?.id) {
    toast("ആദ്യം Login ചെയ്യുക.");
    return;
  }

  const status = $("gameStatus");
  if (status) status.textContent = "Players-നെ തിരയുന്നു...";

  const { data, error } = await db.rpc("quick_match_game", {
    p_game_type: currentGameType
  });

  if (error) {
    console.error("Quick match:", error);
    if (status) status.textContent = error.message;
    return;
  }

  const room = Array.isArray(data) ? data[0] : data;

  if (!room?.room_id) {
    if (status) status.textContent = "Match കണ്ടെത്താനായില്ല.";
    return;
  }

  await openGameRoom(room.room_id, room.room_code);
}

async function openGameRoom(roomId, roomCode) {
  currentGameRoom = {
    id: roomId,
    code: roomCode
  };

  $("gameLobby")?.classList.add("hidden");
  $("gameRoomArea")?.classList.remove("hidden");

  if ($("activeRoomCode")) {
    $("activeRoomCode").textContent = roomCode;
  }

  await loadGameRoom();

  if (gameRealtimeChannel) {
    await db.removeChannel(gameRealtimeChannel);
    gameRealtimeChannel = null;
  }

  gameRealtimeChannel = db
    .channel("game-room-" + roomId)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "game_players",
        filter: "room_id=eq." + roomId
      },
      () => loadGameRoom()
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "game_rooms",
        filter: "id=eq." + roomId
      },
      () => loadGameRoom()
    )
    .subscribe();
}

async function loadGameRoom() {
  if (!currentGameRoom) return;

  const roomId = currentGameRoom.id;

  const { data: room, error: roomError } = await db
    .from("game_rooms")
    .select("*")
    .eq("id", roomId)
    .maybeSingle();

  if (roomError) {
    console.error("Game room load:", roomError);
    toast("Room വിവരങ്ങൾ ലഭിച്ചില്ല: " + roomError.message);
    return;
  }

  if (!room) {
    toast("ഈ Room ലഭ്യമല്ല.");
    return;
  }

  const { data: players, error: playerError } = await db
    .from("game_players")
    .select("display_name, seat_no")
    .eq("room_id", roomId)
    .order("seat_no");

  if (playerError) {
    console.error("Game players load:", playerError);
    toast("Players വിവരങ്ങൾ ലഭിച്ചില്ല: " + playerError.message);
    return;
  }

  const playerBox = $("gamePlayers");

  if (playerBox) {
    playerBox.innerHTML = (players || []).map(player => `
      <div>
        👤 ${safeText(player.display_name)}
        <small>Player ${Number(player.seat_no) + 1}</small>
      </div>
    `).join("");
  }

  const board = $("gameBoard");

  if (board) {
    board.innerHTML = `
      <h3>${room.game_type === "ludo" ? "🎲 Ludo" : "🐍 Snake & Ladder"}</h3>
      <p>Players: ${(players || []).length} / ${room.max_players}</p>
      <p>Status: ${safeText(room.status)}</p>
      <p>മറ്റുള്ളവർ Room-ൽ ചേരുന്നത് കാത്തിരിക്കുക.</p>
    `;
  }
}
// ===============================
// SINGLE PLAYER VS COMPUTER BOTS
// ===============================

let botGame = null;

const snakeLadders = {
  // 🪜 6 Ladders
  2: 23,
  8: 26,
  21: 42,
  28: 84,
  51: 67,
  71: 91,

  // 🐍 6 Snakes
  17: 7,
  32: 10,
  62: 19,
  74: 12,
  95: 45,
  99: 5
};
const LUDO_COLORS = ["#e53935", "#168b45", "#f0b429", "#2878d0"];
const LUDO_NAMES = ["Red", "Green", "Yellow", "Blue"];

function startBotGame() {
  if (!session?.user?.id) {
    toast("ആദ്യം Login ചെയ്യുക.");
    return;
  }

  const count = Number($("botCount")?.value || 3);
  if (![1, 2, 3].includes(count)) {
    toast("1 മുതൽ 3 വരെ Bots തിരഞ്ഞെടുക്കുക.");
    return;
  }

  const names = [profile?.display_name || "You"];
  for (let i = 1; i <= count; i++) {
    names.push("Computer Bot " + i);
  }

  botGame = {
    type: currentGameType,
    players: names.map((name, i) => ({
  name,
  human: i === 0,
  position: 0,
  tokens: [-1, -1, -1, -1],
  color: LUDO_COLORS[i]
})),
     turn: 0,
    finished: false,
    dice: null
  };

  currentGameRoom = null;
  $("gameLobby")?.classList.add("hidden");
  $("gameRoomArea")?.classList.remove("hidden");
  setText("activeRoomCode", "SINGLE PLAYER");

  renderBotGame();
}

/* LUDO TRACK: 52 squares */

const LUDO_PATH = [
  [6,1],[6,2],[6,3],[6,4],[6,5],
  [5,6],[4,6],[3,6],[2,6],[1,6],[0,6],
  [0,7],[0,8],
  [1,8],[2,8],[3,8],[4,8],[5,8],
  [6,9],[6,10],[6,11],[6,12],[6,13],[6,14],
  [7,14],[8,14],
  [8,13],[8,12],[8,11],[8,10],[8,9],
  [9,8],[10,8],[11,8],[12,8],[13,8],[14,8],
  [14,7],[14,6],
  [13,6],[12,6],[11,6],[10,6],[9,6],
  [8,5],[8,4],[8,3],[8,2],[8,1],[8,0],
  [7,0],[6,0]
];

const LUDO_START = [0, 13, 26, 39];

const LUDO_HOME_LANES = [
  [[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],
  [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],
  [[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]],
  [[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]]
];


function renderSnakeBotGame(message = "") {
  const board = $("gameBoard");
  if (!board || !botGame) return;

  const ladders = Object.entries(snakeLadders)
    .filter(([from, to]) => Number(to) > Number(from));

  const snakes = Object.entries(snakeLadders)
    .filter(([from, to]) => Number(to) < Number(from));

  // Number -> SVG board coordinates
  function getCellCenter(number) {
    const n = Math.max(1, Math.min(100, number));
    const rowFromBottom = Math.floor((n - 1) / 10);
    const colInRow = (n - 1) % 10;
    const col = rowFromBottom % 2 === 0
      ? colInRow
      : 9 - colInRow;

    return {
      x: col * 60 + 30,
      y: (9 - rowFromBottom) * 60 + 30
    };
  }

  let cells = "";

  for (let row = 9; row >= 0; row--) {
    const leftToRight = (9 - row) % 2 === 0;

    for (let col = 0; col < 10; col++) {
      const number = leftToRight
        ? row * 10 + col + 1
        : row * 10 + (9 - col) + 1;

      const playersHere = botGame.players
        .filter(p => p.position === number);

      cells += `
        <div class="snake-cell">
          <strong>${number}</strong>
          <div class="cell-player">
            ${playersHere.map(() => "👤").join("")}
          </div>
        </div>
      `;
    }
  }

  
const ladderLines = ladders.map(([from, to]) => {
  const a = getCellCenter(Number(from));
  const b = getCellCenter(Number(to));

  return `
    <g>
      <line x1="${a.x - 6}" y1="${a.y + 8}"
            x2="${b.x - 6}" y2="${b.y - 8}"
            stroke="#8b4513" stroke-width="4"/>
      <line x1="${a.x + 6}" y1="${a.y + 8}"
            x2="${b.x + 6}" y2="${b.y - 8}"
            stroke="#8b4513" stroke-width="4"/>

      ${Array.from({length: 7}, (_, i) => {
        const t = (i + 1) / 8;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        return `<line x1="${x - 6}" y1="${y}"
                      x2="${x + 6}" y2="${y}"
                      stroke="#8b4513" stroke-width="3"/>`;
      }).join("")}

      <path d="M ${b.x - 12} ${b.y - 5}
               L ${b.x} ${b.y - 18}
               L ${b.x + 12} ${b.y - 5}"
            fill="none" stroke="#16a34a"
            stroke-width="5" stroke-linecap="round"/>
    </g>
  `;
}).join("");

const snakeLines = snakes.map(([from, to]) => {
  const a = getCellCenter(Number(from));
  const b = getCellCenter(Number(to));
  const midX = (a.x + b.x) / 2 + 20;

  return `
    <g>
      <path d="M ${a.x} ${a.y}
               Q ${midX} ${(a.y + b.y) / 2}
               ${b.x} ${b.y}"
            fill="none" stroke="#16a34a"
            stroke-width="9" stroke-linecap="round"/>

      <path d="M ${a.x - 9} ${a.y - 3}
               L ${a.x} ${a.y - 17}
               L ${a.x + 9} ${a.y - 3}"
            fill="none" stroke="#dc2626"
            stroke-width="5" stroke-linecap="round"/>

      <path d="M ${b.x - 9} ${b.y - 5}
               L ${b.x} ${b.y + 8}
               L ${b.x + 9} ${b.y - 5}"
            fill="none" stroke="#16a34a"
            stroke-width="4"/>
    </g>
  `;
}).join("");

  board.innerHTML = `
    <h3>🐍 Snake & Ladder</h3>
    <p>${safeText(message)}</p>

    <div class="snake-board-wrap">
      <div class="snake-board">
        ${cells}
        <svg class="snake-overlay"
             viewBox="0 0 600 600"
             preserveAspectRatio="none">
          ${ladderLines}
          ${snakeLines}
        </svg>
      </div>
    </div>

    <div class="snake-player-list">
      ${botGame.players.map(p => `
        <p>${safeText(p.name)} — സ്ഥാനം: ${p.position}</p>
      `).join("")}
    </div>

    ${botGame.finished ? "" : `
      <button type="button" id="snakeRollBtn">
        🎲 Dice Roll
      </button>
    `}
  `;

  $("snakeRollBtn")?.addEventListener("click", () => {
    if (botGame.turn !== 0 || botGame.finished) return;

    const btn = $("snakeRollBtn");
    if (!btn) return;

    btn.disabled = true;
    btn.textContent = "🎲 Dice ഉരുളുന്നു...";

    let count = 0;

    const animation = setInterval(() => {
      btn.textContent =
        "🎲 " + (Math.floor(Math.random() * 6) + 1);

      count++;

      if (count >= 8) {
        clearInterval(animation);

        const dice = Math.floor(Math.random() * 6) + 1;
        playBotMove(dice);
      }
    }, 250);
  });

  if (!botGame.finished && botGame.turn !== 0 && !botGame.botTimer) {
    botGame.botTimer = setTimeout(() => {
      if (!botGame || botGame.finished) return;
      botGame.botTimer = null;
      botTakeTurn();
    }, 1200);
  }
}

function renderBotGame(message = "നിന്റെ ഊഴമാണ്! Dice ഉരുട്ടൂ 🎲") {
  if (!botGame) return;

  const board = $("gameBoard");
  if (!board) return;

  if (botGame.type !== "ludo") {
    renderSnakeBotGame(message);
    return;
  }

  const player = botGame.players[botGame.turn];

  const tokensAt = (index) => {
    return botGame.players.map((p, pi) =>
      p.tokens.map((pos, ti) => {
        if (pos < 0 || pos >= 52) return "";
        const globalPos = (LUDO_START[pi] + pos) % 52;
        if (globalPos !== index) return "";

        return `<span class="ludo-token"
          style="background:${p.color}"
          title="${safeText(p.name)}">
          ${safeText(p.name.slice(0, 5))}-${ti + 1}
        </span>`;
      }).join("")
    ).join("");
  };

const homeLaneCells = LUDO_HOME_LANES.map((lane, playerIndex) =>
  lane.map((coord, laneIndex) => {
    const [x, y] = coord;

    const tokens = botGame.players[playerIndex].tokens
      .map((pos, tokenIndex) =>
        pos === 52 + laneIndex
          ? `<span class="ludo-token"
              style="background:${botGame.players[playerIndex].color}">
              ${safeText(botGame.players[playerIndex].name.slice(0,5))}-${tokenIndex + 1}
            </span>`
          : ""
      ).join("");

    return `
      <div class="ludo-square"
        style="grid-column:${x + 1};grid-row:${y + 1};
               background:${botGame.players[playerIndex].color}">
        <div class="ludo-square-tokens">${tokens}</div>
      </div>
    `;
  }).join("")
).join("");

   
  const cells = LUDO_PATH.map((coord, index) => {
  const [x, y] = coord;

  const safeSquares = [0, 8, 13, 21, 26, 34, 39, 47];

  const isSafe = safeSquares.includes(index);

  return `
    <div class="ludo-square"
      style="
        grid-column:${x + 1};
        grid-row:${y + 1};
        background:${isSafe ? '#ffe082' : '#ffffff'};
        border:1px solid #536477;
      ">
      ${isSafe ? "★" : ""}
      <div class="ludo-square-tokens">
        ${tokensAt(index)}
      </div>
    </div>
  `;
}).join("");

  
const homeZones = [
  { x: 1, y: 1, color: "#e53935", label: "RED" },
  { x: 10, y: 1, color: "#168b45", label: "GREEN" },
  { x: 1, y: 10, color: "#f0b429", label: "YELLOW" },
  { x: 10, y: 10, color: "#2878d0", label: "BLUE" }
].map(zone => `
  <div class="ludo-home"
    style="
      grid-column:${zone.x}/span 6;
      grid-row:${zone.y}/span 6;
      background:${zone.color};
    ">
    <strong>${zone.label} HOME</strong>
  </div>
`).join("");

  const playerCards = botGame.players.map((p, i) => `
    <div class="bot-player-card"
      style="border-left:5px solid ${p.color}">
      <strong>${p.human ? "👤" : "🤖"} ${safeText(p.name)}</strong>
      <span>${p.tokens.filter(t => t === 57).length}/4 Home</span>
      ${i === botGame.turn ? " 👈 Turn" : ""}
    </div>
  `).join("");

  const homeTokens = botGame.players.map((p, pi) => `
    <div class="ludo-token-home" style="border-color:${p.color}">
      <strong>${safeText(p.name)}</strong>
      ${p.tokens.map((pos, ti) => `
        <span class="ludo-home-token"
          style="background:${p.color}">
          ${pos === -1 ? ti + 1 : pos === 57 ? "✓" : "•"}
        </span>
      `).join("")}
    </div>
  `).join("");

 
  board.innerHTML = `
    <div class="bot-game-screen">
      <h2>🎲 Ludo vs Bots</h2>

      <div class="bot-player-list">${playerCards}</div>

      <div class="ludo-board">
        ${homeZones}
        ${cells}
        ${homeLaneCells}
        <div class="ludo-center"
          style="grid-column:7/span 3;grid-row:7/span 3">
          🏆
        </div>
      </div>

      <h3>Players & Tokens</h3>
      <div class="ludo-home-list">${homeTokens}</div>

      <div class="bot-turn">
        <h3>${safeText(player.name)}-ന്റെ ഊഴം</h3>
        <div class="bot-dice">${botGame.dice || "🎲"}</div>
        <p>${safeText(message)}</p>

        ${!botGame.finished && player.human && botGame.pendingTokens?.length
          ? `
            <h3>നീക്കേണ്ട ഗോട്ടി തിരഞ്ഞെടുക്കൂ</h3>
            <div class="ludo-choice-buttons">
              ${botGame.pendingTokens.map(index => `
                <button type="button" class="btn primary"
                  data-ludo-token="${index}">
                  ഗോട്ടി ${index + 1}
                </button>
              `).join("")}
            </div>
          `
          : !botGame.finished && player.human
            ? `<button type="button" class="btn primary" data-bot-roll>
                 🎲 Roll Dice
               </button>`
            : ""}
      </div>
    </div>
  `;

  if (!botGame.finished && !player.human) {
  if (!botGame.botTimer) {
    botGame.botTimer = setTimeout(() => {
      if (!botGame || botGame.finished) return;

      botGame.botTimer = null;
      botTakeTurn();
    }, 1200);
  }
}
}

function botTakeTurn() {
  if (!botGame || botGame.finished) return;

  const player = botGame.players[botGame.turn];

  if (!player || player.human) return;

  const dice = Math.floor(Math.random() * 6) + 1;

  playBotMove(dice);
}


function playBotMove(dice) {
  if (!botGame || botGame.finished) return;

  const player = botGame.players[botGame.turn];
  if (!player) return;

  botGame.dice = dice;

  if (botGame.type !== "ludo") {
    let message = `${player.name} ഉരുട്ടിയത് ${dice} 🎲`;

    if (player.position + dice <= 100) {
      player.position += dice;
      const jump = snakeLadders[player.position];

      if (jump) {
        message += jump > player.position
          ? " — ഏണി കയറി! 🪜"
          : " — പാമ്പ് കടിച്ചു! 🐍";
        player.position = jump;
      }
    } else {
      message += " — കൃത്യമായ നമ്പർ വേണം.";
    }

    if (player.position === 100) {
      botGame.finished = true;
      renderBotGame(`🏆 ${player.name} വിജയിച്ചു!`);
      return;
    }

    if (dice !== 6) {
      botGame.turn = (botGame.turn + 1) % botGame.players.length;
    }

    renderBotGame(message);
    return;
  }

  const available = player.tokens
    .map((pos, index) => ({ pos, index }))
    .filter(t =>
      (t.pos === -1 && dice === 6) ||
      (t.pos >= 0 && t.pos < 57 && t.pos + dice <= 57)
    );

  if (available.length === 0) {
    if (dice !== 6) {
      botGame.turn = (botGame.turn + 1) % botGame.players.length;
    }
    renderBotGame(`${player.name}: നീക്കാൻ പറ്റുന്ന ഗോട്ടിയില്ല.`);
    return;
  }

  // Bot selects a legal token automatically.
  // Human chooses a token using the buttons shown below.
  if (!player.human) {
    const chosen = available[
      Math.floor(Math.random() * available.length)
    ];
    moveLudoToken(player, chosen.index, dice);
    return;
  }

  botGame.pendingDice = dice;
  botGame.pendingTokens = available.map(t => t.index);
  renderBotGame(
    `നീക്കേണ്ട ഗോട്ടി തിരഞ്ഞെടുക്കൂ (${available.length} ഗോട്ടികൾ).`
  );
}



function moveLudoToken(player, tokenIndex, dice) {
  if (!botGame || botGame.finished) return;

  const oldPosition = player.tokens[tokenIndex];

  if (oldPosition === -1) {
    if (dice !== 6) return;
    player.tokens[tokenIndex] = 0;
  } else {
    if (oldPosition >= 57) return;

    const newPosition = oldPosition + dice;
    if (newPosition > 57) return;

    player.tokens[tokenIndex] = newPosition;
  }

  const playerIndex = botGame.players.indexOf(player);
  const newPosition = player.tokens[tokenIndex];
  const safeSquares = [0, 8, 13, 21, 26, 34, 39, 47];

  let capturedPlayers = [];

  if (newPosition < 52) {
    const globalPosition =
      (LUDO_START[playerIndex] + newPosition) % 52;

    if (!safeSquares.includes(globalPosition)) {
      botGame.players.forEach((other, otherIndex) => {
        if (other === player) return;

        other.tokens = other.tokens.map((pos, index) => {
          if (pos < 0 || pos >= 52) return pos;

          const otherGlobal =
            (LUDO_START[otherIndex] + pos) % 52;

          if (otherGlobal === globalPosition) {
            capturedPlayers.push({
              name: other.name,
              token: index + 1
            });
            return -1;
          }

          return pos;
        });
      });
    }
  }

  botGame.pendingDice = null;
  botGame.pendingTokens = [];

  if (player.tokens.every(pos => pos === 57)) {
    botGame.finished = true;
    renderBotGame(`🏆 ${player.name} വിജയിച്ചു!`);
    return;
  }

  if (dice !== 6) {
    botGame.turn =
      (botGame.turn + 1) % botGame.players.length;
  }

  if (capturedPlayers.length) {
    capturedPlayers.forEach(victim => {
      showLudoAttackNotice(player.name, victim.name);
    });

    renderBotGame(
      `🎉 ${player.name} ${capturedPlayers.length} ഗോട്ടി വെട്ടി!`
    );
  } else {
    renderBotGame(`${player.name} ഗോട്ടി ${tokenIndex + 1} നീക്കി! 🎲`);
  }
}

function showLudoAttackNotice(attacker, victim) {
  const oldNotice = document.getElementById("ludoAttackNotice");
  if (oldNotice) oldNotice.remove();

  const notice = document.createElement("div");
  notice.id = "ludoAttackNotice";

  notice.innerHTML = `
    <div class="ludo-attack-card">
      <div class="ludo-attack-emoji">🎉😂🎊</div>
      <h2>സവാരിഗിരിഗിരി!</h2>
      <h3>🏆 CONGRATULATIONS!</h3>
      <p>⚔️ ആക്രമിച്ചത്: <b>${safeText(attacker)}</b></p>
      <p>😭 ഗോട്ടി പോയത്: <b>${safeText(victim)}</b></p>
      <h3>അടിപൊളി അറ്റാക്ക്! 🤣</h3>
    </div>
  `;

  document.body.appendChild(notice);

  setTimeout(() => {
    notice.remove();
  }, 3000);
}

function handleBotDiceRoll() {
  if (!botGame || botGame.finished) return;
  const player = botGame.players[botGame.turn];
  if (!player?.human) return;

  playBotMove(Math.floor(Math.random() * 6) + 1);
}

/* -------------------- EVENT LISTENERS -------------------- */

function bindEvents() {
   $("backToMembersBtn")?.addEventListener("click", () => {
  navigate("members");
});

$("memberWallPostForm")?.addEventListener(
  "submit", postMemberWall
);
   $("myWallPostForm")?.addEventListener(
  "submit", postMyWallPost
);

$("myWallIncomingRequests")?.addEventListener("click", event => {
  const accept = event.target.closest("[data-mywall-accept]");
  const reject = event.target.closest("[data-mywall-reject]");

  if (accept) {
    updateIncomingRequest(accept.dataset.mywallAccept, "accepted");
  }

  if (reject) {
    updateIncomingRequest(reject.dataset.mywallReject, "rejected");
  }
});

$("friendsListBtn")?.addEventListener("click", loadFriends);
  $("welcomeLoginBtn")?.addEventListener("click", () => showAuth("login"));
  $("welcomeSignupBtn")?.addEventListener("click", () => showAuth("signup"));

  $("backWelcomeBtn")?.addEventListener("click", showWelcome);
  $("showLoginBtn")?.addEventListener("click", () => showAuth("login"));
  $("showSignupBtn")?.addEventListener("click", () => showAuth("signup"));

  $("signupForm")?.addEventListener("submit", registerMember);
  $("loginForm")?.addEventListener("submit", loginMember);
  $("logoutBtn")?.addEventListener("click", logout);

  $("profileForm")?.addEventListener("submit", saveProfile);
  $("chatForm")?.addEventListener("submit", sendChat);
   
/* FLOATING CHAT EVENTS */

$("floatingChatToggle")?.addEventListener("click", async () => {
  const panel = $("floatingChatPanel");

  if (!panel) {
    console.error("floatingChatPanel not found");
    return;
  }

  panel.classList.remove("hidden");

  if (!chatChannel) {
    await loadChat();
  } else {
    await loadChatMessagesOnly();
  }

  $("floatingChatInput")?.focus();
});

$("floatingChatClose")?.addEventListener("click", () => {
  $("floatingChatPanel")?.classList.add("hidden");
});

$("floatingChatForm")?.addEventListener("submit", sendChat);

$("floatingChatMessages")?.addEventListener("click", async event => {
  const button = event.target.closest("[data-delete-chat]");
  if (!button || !isAdmin()) return;

  const messageId = button.dataset.deleteChat;

  if (!confirm("ഈ Chat Message Delete ചെയ്യട്ടെയോ?")) return;

  const { error } = await db
    .from("chat_messages")
    .delete()
    .eq("id", messageId);

  if (error) {
    toast("Delete ചെയ്യാനായില്ല: " + error.message);
    return;
  }

  toast("Message Deleted! 🗑️");
  await loadChatMessagesOnly();
});

/* WALL POST DELETE */
$("memberWallPosts")?.addEventListener("click", async event => {
  const button = event.target.closest("[data-delete-wall-post]");
  if (!button || !isAdmin()) return;

  const postId = button.dataset.deleteWallPost;

  if (!confirm("ഈ Wall Post Delete ചെയ്യട്ടെയോ?")) return;

  const { error } = await db
    .from("member_wall_posts")
    .delete()
    .eq("id", postId);

  if (error) {
    toast("Delete ചെയ്യാനായില്ല: " + error.message);
    return;
  }

  toast("Wall Post Deleted! 🗑️");
  await loadMemberWallPosts();
});
   
   $("chatInput")?.addEventListener("input", () => {
  if (typingTimer) return;

  typingTimer = setTimeout(async () => {
    typingTimer = null;
    await sendTypingStatus();
  }, 700);
});
  $("wishForm")?.addEventListener("submit", postWish);
  $("contactForm")?.addEventListener("submit", submitContactMessage);
$("prevMonth")?.addEventListener("click", () => {
  changeCalendarMonth(-1);
});

$("nextMonth")?.addEventListener("click", () => {
  changeCalendarMonth(1);
});
   
   ["todayBirthdays", "upcomingBirthdays"].forEach(id => {
  const box = $(id);
  if (!box) return;

  box.addEventListener("click", event => {
    const button = event.target.closest("[data-wish-toggle]");
    if (!button) return;

    const recipientId = button.dataset.wishToggle;
    const form = box.querySelector(
      `[data-wish-form="${recipientId}"]`
    );

    if (form) {
      form.classList.toggle("hidden");
    }
  });

  box.addEventListener("submit", event => {
    if (event.target.matches(".birthday-wish-form")) {
      postBirthdayWish(event);
    }
  });
});
  document.querySelectorAll(".nav-link[data-page]").forEach(button => {
    button.addEventListener("click", () => {
      navigate(button.dataset.page);
    });
  });
   document.addEventListener("click", event => {
  const link = event.target.closest("[data-open-member]");
  if (!link) return;

  event.preventDefault();
  openMemberWall(link.dataset.openMember);
});
   
$("incomingRequestsBtn")?.addEventListener(
  "click", loadIncomingRequests
);

$("incomingRequestsList")?.addEventListener("click", event => {
  const accept = event.target.closest("[data-accept-request]");
  const reject = event.target.closest("[data-reject-request]");

  if (accept) {
    updateIncomingRequest(
      accept.dataset.acceptRequest, "accepted"
    );
  }

  if (reject) {
    updateIncomingRequest(
      reject.dataset.rejectRequest, "rejected"
    );
  }
});
document.querySelectorAll(".mywall-tab").forEach(button => {
  button.addEventListener("click", () => {
    const tabName = button.dataset.tab;

    document.querySelectorAll(".mywall-tab").forEach(tab => {
      tab.classList.remove("active");
    });

    document.querySelectorAll(".mywall-tab-content").forEach(panel => {
      panel.classList.remove("active");
    });

    button.classList.add("active");
    document.getElementById(tabName)?.classList.add("active");
  });
});
   // GAME ZONE EVENTS

document.querySelectorAll("[data-game]").forEach(button => {
  button.addEventListener("click", () => {
    selectGame(button.dataset.game);
  });
});

$("createGameRoom")?.addEventListener("click", createGameRoom);

$("joinGameRoom")?.addEventListener("submit", joinGameRoom);

$("quickGameMatch")?.addEventListener("click", quickMatchGame);
   // SINGLE PLAYER VS BOTS

$("playWithBot")?.addEventListener("click", startBotGame);
   // SINGLE PLAYER VS BOTS

$("playWithBot")?.addEventListener("click", startBotGame);

$("gameBoard")?.addEventListener("click", event => {

  if (event.target.closest("[data-bot-roll]")) {
    handleBotDiceRoll();
    return;
  }

  const tokenButton = event.target.closest("[data-ludo-token]");

  if (tokenButton && botGame?.type === "ludo") {
    const index = Number(tokenButton.dataset.ludoToken);
    const player = botGame.players[botGame.turn];

    if (botGame.pendingTokens?.includes(index)) {
      moveLudoToken(player, index, botGame.pendingDice);
    }
    return;
  }

});
}

   /* -------------------- APP START -------------------- */

async function start() {
  try {
    if (!window.supabase || !db) {
      throw new Error(
        "Supabase library did not load. Check your internet connection."
      );
    }

    bindEvents();

    const { data, error } = await db.auth.getSession();

    if (error) throw error;

    session = data?.session || null;

    if (session) {
      await ensureProfile();
      await loadAdminRole();
      setLoggedInUI();
      await navigate("home");
      await showBirthdayCelebration();
    } else {
      setLoggedInUI();
      showWelcome();
    }

    db.auth.onAuthStateChange((_event, newSession) => {
      if (newSession && !session) {
        session = newSession;

        setTimeout(async () => {
          try {
            await ensureProfile();
            await loadAdminRole();
            setLoggedInUI();
            await navigate("home");
            await showBirthdayCelebration();
          } catch (error) {
            console.error("Auth state update error:", error);
            toast(error.message || "Could not load your account.");
          }
        }, 0);

      } else if (!newSession && session) {
        session = null;
        profile = null;

        if (chatChannel) {
          db.removeChannel(chatChannel);
          chatChannel = null;
        }

        setLoggedInUI();
        showWelcome();
      }
    });

  } catch (error) {
    console.error("Startup error:", error);
    showWelcome();

    toast(
      "App connection error: " +
      (error.message || "Please refresh.")
    );
  }
}

start();
