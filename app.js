// =====================================
// LIPI - SUPABASE MEMBER SYSTEM
// =====================================

const demoBirthdays = [
  {name:"Riya", day:27, month:10},
  {name:"Aadhi Dev", day:29, month:10},
  {name:"Siyara", day:30, month:10},
  {name:"Mayana", day:5, month:10},
  {name:"Aali Mammoos", day:12, month:10},
  {name:"Nila", day:20, month:10}
];

const today = new Date();
let shownMonth = new Date(today.getFullYear(), today.getMonth(), 1);
let currentSession = null;
let currentProfile = null;

const monthNames = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December"
];

const $ = id => document.getElementById(id);


// =====================================
// CALENDAR
// =====================================

function renderCalendar() {
  $("monthLabel").textContent =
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

  let html = headings
    .map(d => `<div class="day-name">${d}</div>`)
    .join("");

  for (let i = 0; i < first; i++) {
    html += `<div class="day-cell empty"></div>`;
  }

  for (let day = 1; day <= total; day++) {
    const isToday =
      day === today.getDate() &&
      shownMonth.getMonth() === today.getMonth() &&
      shownMonth.getFullYear() === today.getFullYear();

    const hasBirthday = demoBirthdays.some(
      b => b.day === day && b.month === shownMonth.getMonth()
    );

    html += `
      <div class="day-cell ${isToday ? "today" : ""} ${hasBirthday ? "has-birthday" : ""}">
        ${day}
      </div>
    `;
  }

  $("calendarGrid").innerHTML = html;
}


// =====================================
// DASHBOARD STATISTICS
// =====================================

function renderStats() {
  const thisMonth = demoBirthdays.filter(
    b => b.month === today.getMonth()
  ).length;

  const startToday = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate()
  );

  const upcoming = demoBirthdays.filter(b => {
    const date = new Date(today.getFullYear(), b.month, b.day);
    return date >= startToday;
  }).length;

  const todays = demoBirthdays.filter(
    b => b.month === today.getMonth() &&
         b.day === today.getDate()
  ).length;

  $("monthCount").textContent = thisMonth;
  $("upcomingCount").textContent = upcoming;
  $("todayCount").textContent = todays;

  $("todayDate").textContent = today.toLocaleDateString(
    "en-GB",
    {day:"numeric", month:"long"}
  );

  const sorted = demoBirthdays
    .map(b => ({
      ...b,
      date: new Date(today.getFullYear(), b.month, b.day)
    }))
    .filter(b => b.date >= startToday)
    .sort((a,b) => a.date - b.date)
    .slice(0,4);

  $("upcomingList").innerHTML = sorted.length
    ? sorted.map(b => {
        const diff = Math.ceil(
          (b.date - startToday) / 86400000
        );

        return `
          <div class="upcoming-row">
            <div class="avatar">${escapeHTML(b.name[0])}</div>
            <strong>
              ${b.day} ${monthNames[b.month].slice(0,3)}
              — ${escapeHTML(b.name)}
            </strong>
            <span class="count-pill">
              ${diff === 0 ? "Today" : `${diff} days left`}
            </span>
          </div>
        `;
      }).join("")
    : `<p>No demo birthdays coming up.</p>`;
}


// =====================================
// HELPER FUNCTIONS
// =====================================

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;",
    "<":"&lt;",
    ">":"&gt;",
    '"':"&quot;",
    "'":"&#39;"
  })[char]);
}

function showToast(message) {
  const t = $("toast");
  t.textContent = message;
  t.classList.add("show");

  setTimeout(() => {
    t.classList.remove("show");
  }, 3000);
}


// =====================================
// OTHER PAGES
// =====================================

const pages = {
  calendar: [
    "Birthday Calendar",
    `<p>Browse birthdays month by month. Birthday dates shown here are sample data.</p>`
  ],

  wishes: [
    "Birthday Wish Wall",
    `
      <p>Leave a kind birthday wish for a Lipi member.</p>

      <div class="form-row">
        <label>Your display name</label>
        <input id="wishName" placeholder="Your Lipi name">
      </div>

      <div class="form-row">
        <label>Your wish</label>
        <textarea id="wishText" rows="3"
          placeholder="Write a lovely birthday wish…"></textarea>
      </div>

      <button class="primary-btn" id="sendWish">
        Preview wish
      </button>
    `
  ],

  friendship: [
    "Friendship Corner",
    `
      <p>A home for our story, friendship quotes and memories.</p>
      <h3>Our Story</h3>
      <p>Different people, different stories, one lovely circle.</p>
      <h3>Memory Book</h3>
      <p>Our friendship memories will live here.</p>
    `
  ],

  about: [
    "About Lipi",
    `
      <p><strong>Lipi — A Little World of Us</strong></p>
      <p>A digital friendship community created to remember birthdays,
      share kind wishes and preserve happy memories.</p>
      <p>Privacy comes first. Members control which profile details
      are public.</p>
    `
  ]
};


// =====================================
// REGISTRATION AND LOGIN PAGE
// =====================================

function joinPageHTML() {

  if (currentSession) {
    return `
      <div class="panel" style="padding:20px">

        <h3>Welcome to Lipi ❤️</h3>

        <p>You are logged in.</p>

        <p><strong>Email:</strong>
          ${escapeHTML(currentSession.user.email)}
        </p>

        <hr>

        <h3>My Member Profile</h3>

        <form id="profileForm">

          <div class="form-row">
            <label>Lipi / Pen Name</label>
            <input id="profileName" required maxlength="60"
              value="${escapeHTML(currentProfile?.display_name || "")}">
          </div>

          <div class="form-row">
            <label>About Me</label>
            <textarea id="profileBio" rows="3"
              maxlength="500">${escapeHTML(currentProfile?.bio || "")}</textarea>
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
            <input type="number" id="birthdayDay"
              min="1" max="31"
              value="${currentProfile?.birthday_day || ""}"
              placeholder="Day (1–31)">
          </div>

          <div class="form-row">
            <label>
              <input type="checkbox" id="publicProfile"
                ${currentProfile?.is_public ? "checked" : ""}>
              Allow my profile to be visible to signed-in members
            </label>
          </div>

          <button type="submit" class="primary-btn">
            Save My Profile ❤️
          </button>

        </form>

        <hr>

        <button class="primary-btn" id="logoutBtn">
          Logout
        </button>

      </div>
    `;
  }

  return `
    <div class="panel" style="padding:20px">

      <h2>Join Our Lipi Family ❤️</h2>

      <p>Create your member account.</p>

      <form id="signupForm">

        <div class="form-row">
          <label>Your Lipi / Pen Name</label>
          <input id="signupName" required maxlength="60"
            placeholder="Enter your name">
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
            placeholder="At least 8 characters">
        </div>

        <button type="submit" class="primary-btn">
          Create Account ❤️
        </button>

      </form>

      <hr>

      <h3>Already a Member?</h3>

      <form id="loginForm">

        <div class="form-row">
          <label>Email Address</label>
          <input type="email" id="loginEmail" required
            placeholder="Your email">
        </div>

        <div class="form-row">
          <label>Password</label>
          <input type="password" id="loginPassword"
            required placeholder="Your password">
        </div>

        <button type="submit" class="primary-btn">
          Login
        </button>

      </form>

      <p class="muted">
        Your email is used for account access and is not displayed
        on your public profile.
      </p>

    </div>
  `;
}


// =====================================
// LOAD MEMBER PROFILE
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
    console.error(error);
    showToast("Could not load profile.");
    return;
  }

  currentProfile = data;
}


// =====================================
// SIGN UP
// =====================================

async function registerMember(event) {
  event.preventDefault();

  const name = $("signupName").value.trim();
  const email = $("signupEmail").value.trim();
  const password = $("signupPassword").value;

  if (name.length < 2) {
    showToast("Please enter your Lipi name.");
    return;
  }

  if (password.length < 8) {
    showToast("Password must have at least 8 characters.");
    return;
  }

  const button = event.submitter;
  button.disabled = true;
  button.textContent = "Creating account...";

  const { data, error } = await supabaseClient.auth.signUp({
    email,
    password,
    options: {
      data: {
        display_name: name
      }
    }
  });

  button.disabled = false;
  button.textContent = "Create Account ❤️";

  if (error) {
    showToast(error.message);
    return;
  }

  if (data.session) {
    currentSession = data.session;
    await loadProfile();
    openPage("join");
    showToast("Welcome to Lipi! ❤️");
  } else {
    showToast("Account created! Please confirm your email, then login.");
  }
}


// =====================================
// LOGIN
// =====================================

async function loginMember(event) {
  event.preventDefault();

  const email = $("loginEmail").value.trim();
  const password = $("loginPassword").value;

  const button = event.submitter;
  button.disabled = true;
  button.textContent = "Logging in...";

  const { data, error } = await supabaseClient.auth
    .signInWithPassword({
      email,
      password
    });

  button.disabled = false;
  button.textContent = "Login";

  if (error) {
    showToast(error.message);
    return;
  }

  currentSession = data.session;

  await loadProfile();

  openPage("join");
  showToast("Login successful! ❤️");
}


// =====================================
// SAVE PROFILE
// =====================================

async function saveProfile(event) {
  event.preventDefault();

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
      showToast("Please enter a valid birthday month and date.");
      return;
    }

    const daysInMonth = new Date(
      2024,
      Number(month),
      0
    ).getDate();

    if (day > daysInMonth) {
      showToast("That date does not exist in the selected month.");
      return;
    }
  }

  const profile = {
    id: currentSession.user.id,
    display_name: name,
    bio: bio,
    birthday_month: month ? Number(month) : null,
    birthday_day: day,
    is_public: $("publicProfile").checked
  };

  const button = event.submitter;
  button.disabled = true;
  button.textContent = "Saving...";

  const { error } = await supabaseClient
    .from("profiles")
    .upsert(profile, { onConflict: "id" });

  button.disabled = false;
  button.textContent = "Save My Profile ❤️";

  if (error) {
    console.error(error);
    showToast("Profile save failed: " + error.message);
    return;
  }

  await loadProfile();

  showToast("Your profile has been saved! ❤️");
  openPage("join");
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

  currentSession = null;
  currentProfile = null;

  openPage("join");
  showToast("You have logged out.");
}


// =====================================
// OPEN WEBSITE PAGES
// =====================================

function openPage(page) {

  document.querySelectorAll(".nav-link").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  const content = $("contentPage");

  if (page === "home") {
    content.classList.add("hidden");
    document.querySelector(".top-grid").classList.remove("hidden");
    document.querySelector(".bottom-grid").classList.remove("hidden");
    return;
  }

  document.querySelector(".top-grid").classList.add("hidden");
  document.querySelector(".bottom-grid").classList.add("hidden");

  content.classList.remove("hidden");

  if (page === "join") {
    $("contentTitle").textContent = "Join Our Circle ❤️";
    $("contentBody").innerHTML = joinPageHTML();

    if ($("signupForm")) {
      $("signupForm").addEventListener("submit", registerMember);
    }

    if ($("loginForm")) {
      $("loginForm").addEventListener("submit", loginMember);
    }

    if ($("profileForm")) {
      $("profileForm").addEventListener("submit", saveProfile);
    }

    if ($("logoutBtn")) {
      $("logoutBtn").addEventListener("click", logoutMember);
    }
  } else {
    $("contentTitle").textContent = pages[page][0];
    $("contentBody").innerHTML = pages[page][1];

    if (page === "wishes") {
      $("sendWish").addEventListener("click", () => {
        showToast("Wish preview only. Saving wishes will be added next.");
      });
    }
  }

  window.scrollTo({top:0, behavior:"smooth"});
}


// =====================================
// NAVIGATION EVENTS
// =====================================

document.querySelectorAll("[data-page]").forEach(button => {
  button.addEventListener("click", () => {
    openPage(button.dataset.page);
  });
});

$("prevMonth").addEventListener("click", () => {
  shownMonth.setMonth(shownMonth.getMonth() - 1);
  renderCalendar();
});

$("nextMonth").addEventListener("click", () => {
  shownMonth.setMonth(shownMonth.getMonth() + 1);
  renderCalendar();
});


// =====================================
// AUTH SESSION CHECK
// =====================================

async function startLipi() {

  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    console.error(error);
    showToast("Could not check login status.");
  }

  currentSession = data?.session || null;

  if (currentSession) {
    await loadProfile();
  }

  renderCalendar();
  renderStats();
}

supabaseClient.auth.onAuthStateChange((_event, session) => {
  currentSession = session;
});


// =====================================
// START WEBSITE
// =====================================

startLipi();