/* നമ്മുടെ ലോകം — Supabase client
   Keep your existing Supabase URL and publishable/anon key here.
   Never put a service_role key in browser code. */
const SUPABASE_URL = "https://ltxjukcecttytotxvuqy.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_Dv9TCY5UOJhXwcJ675LjiQ_Cckjh6vM";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const $ = (id) => document.getElementById(id);
let session = null, profile = null, members = [], chatChannel = null;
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
const pageNames = {home:"Home",calendar:"Birthday Calendar",members:"Members",chat:"Group Chat",wishes:"Wish Wall",profile:"My Profile",contact:"Complaint / Contact"};
// Optional: add the official support email when you have one.
const ADMIN_CONTACT_EMAIL = "";

function toast(message){
  const el=$("toast");
  if(!el){ console.log(message); return; }
  el.textContent=message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer=setTimeout(()=>el.classList.remove("show"),2800);
}
function showAuth(mode){
  document.body.classList.remove("logged-out");
  document.body.classList.add("auth-open");
  $("welcomeScreen")?.classList.add("hidden");
  $("appShell")?.classList.remove("hidden");
  document.querySelectorAll("#appShell .page").forEach(p=>p.classList.add("hidden"));
  $("authPage")?.classList.remove("hidden");
  $("signupSection")?.classList.toggle("hidden",mode!=="signup");
  $("loginSection")?.classList.toggle("hidden",mode!=="login");
  if($("authMessage")) $("authMessage").textContent="";
  window.scrollTo({top:0,behavior:"smooth"});
}
function showWelcome(){
  document.body.classList.add("logged-out");
  document.body.classList.remove("auth-open");
  $("authPage")?.classList.add("hidden");
  $("appShell")?.classList.add("hidden");
  $("welcomeScreen")?.classList.remove("hidden");
  window.scrollTo({top:0,behavior:"smooth"});
}
function setLoggedInUI(){
  const loggedIn=!!session;
  document.body.classList.toggle("logged-out",!loggedIn);
  if(loggedIn) document.body.classList.remove("auth-open");
  $("welcomeScreen")?.classList.toggle("hidden",loggedIn);
  $("appShell")?.classList.toggle("hidden",!loggedIn);
  $("authPage")?.classList.add("hidden");
  if(loggedIn && $("userChip")) $("userChip").textContent="💙 "+(profile?.display_name || "Member");
}
function navigate(page){
  if(!session){showAuth("login");return}
  document.body.classList.remove("auth-open","logged-out");
  $("appShell")?.classList.remove("hidden");
  document.querySelectorAll(".page").forEach(p=>p.classList.add("hidden"));
  $(page+"Page")?.classList.remove("hidden");
  $("pageHeading").textContent=pageNames[page]||page;
  document.querySelectorAll(".nav-link[data-page]").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  if(page==="members") loadMembers();
  if(page==="calendar") loadBirthdays();
  if(page==="chat") loadChat();
  if(page==="wishes") loadWishes();
  if(page==="profile") fillProfile();
  if(page==="contact") fillContactForm();
   if (page === "profile") {
  await loadMyProfile();
}
}
function safeText(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function defaultPrivacy(){return Object.fromEntries(Object.values(privacyFields).map(k=>[k,false]))}

async function registerMember(e){
  e.preventDefault();
  const name=$("signupName").value.trim(), email=$("signupEmail").value.trim(), password=$("signupPassword").value;
  $("authMessage").textContent="Creating account...";
  const {data,error}=await db.auth.signUp({email,password,options:{data:{display_name:name}}});
  if(error){$("authMessage").textContent=error.message;return}
  if(data.session){
    session=data.session;
    await ensureProfile(name);
    setLoggedInUI(); navigate("home"); await refreshHome();
    toast("Account created. Welcome!");
  }else{
    $("authMessage").textContent="Account created. Email confirmation ആവശ്യമായിരിക്കാം. Email verify ചെയ്ത ശേഷം Login ചെയ്യൂ.";
    $("loginEmail").value=email;
    $("signupForm").reset();
  }
}
async function loginMember(e){
  e.preventDefault();
  $("authMessage").textContent="Logging in...";
  const {data,error}=await db.auth.signInWithPassword({email:$("loginEmail").value.trim(),password:$("loginPassword").value});
  if(error){$("authMessage").textContent=error.message;return}
  session=data.session;
  await ensureProfile();
  setLoggedInUI(); navigate("home"); await refreshHome();
  toast("Welcome back!");
}
async function logout(){
  if(chatChannel){await db.removeChannel(chatChannel);chatChannel=null}
  await db.auth.signOut();session=null;profile=null;setLoggedInUI();showWelcome();
}
async function ensureProfile(nameFromSignup){
  if(!session?.user)return;
  const {data,error}=await db.from("profiles").select("*").eq("id",session.user.id).maybeSingle();
  if(error){console.error(error);return}
  if(data){profile=data;return}
  const name=nameFromSignup||session.user.user_metadata?.display_name||"Lipi Member";
  const {data:created,error:insertError}=await db.from("profiles").insert({
    id:session.user.id,display_name:name,is_public:true,
    ...defaultPrivacy()
  }).select().single();
  if(insertError){console.error(insertError);toast("Profile setup: "+insertError.message);return}
  profile=created;
}
async function refreshHome(){
  const [{count:memberCount},{count:wishCount},{count:chatCount}]=await Promise.all([
    db.from("profiles").select("*",{count:"exact",head:true}).eq("is_public",true),
    db.from("birthday_wishes").select("*",{count:"exact",head:true}),
    db.from("chat_messages").select("*",{count:"exact",head:true})
  ]);
  $("memberCount").textContent=memberCount??0;$("wishCount").textContent=wishCount??0;$("chatCount").textContent=chatCount??0;
  await loadTodayBirthdays();
}
async function loadMembers(){
  const {data,error}=await db.from("profiles").select("*").eq("is_public",true).limit(200);
  if(error){$("membersList").textContent=error.message;return}
  members=data||[];
  $("membersList").innerHTML=members.map(memberCard).join("")||'<p class="empty-state">No public members yet.</p>';
}
function memberCard(m){
  const photo=m.show_avatar&&m.avatar_url?`<img src="${safeText(m.avatar_url)}" alt="Profile photo">`:"";
  const name=m.show_name===true?safeText(m.display_name):"Lipi Member";
  const bits=[];
  if(m.show_birth_date&&m.birthday_month&&m.birthday_day)bits.push("🎂 "+String(m.birthday_day).padStart(2,"0")+"/"+String(m.birthday_month).padStart(2,"0"));
  if(m.show_location&&m.location)bits.push("📍 "+safeText(m.location));
  if(m.show_bio&&m.bio)bits.push(safeText(m.bio));
  if(m.show_interests&&m.interests)bits.push("♡ "+safeText(m.interests));
  if(m.show_pratilipi&&m.pratilipi_link)bits.push(`<a href="${safeText(m.pratilipi_link)}" target="_blank" rel="noopener">Pratilipi Profile ↗</a>`);
  return `<article class="member-card">${photo}<h4>${name}</h4>${bits.map(x=>`<p>${x}</p>`).join("")}</article>`;
}
async function loadBirthdays(){
  const {data,error}=await db.from("profiles").select("*").eq("is_public",true).eq("show_calendar",true);
  if(error){$("birthdayList").textContent=error.message;return}
  const list=(data||[]).filter(m=>m.birthday_month&&m.birthday_day).sort((a,b)=>a.birthday_month-b.birthday_month||a.birthday_day-b.birthday_day);
  $("birthdayList").innerHTML=list.map(m=>`<article class="member-card"><h4>${m.show_name?safeText(m.display_name):"Lipi Member"}</h4><p>🎂 ${String(m.birthday_day).padStart(2,"0")}/${String(m.birthday_month).padStart(2,"0")}</p></article>`).join("")||'<p class="empty-state">No birthdays shared yet.</p>';
}
async function loadTodayBirthdays(){
  const today=new Date(), month=today.getMonth()+1, day=today.getDate();
  const {data}=await db.from("profiles").select("*").eq("is_public",true).eq("show_calendar",true).eq("birthday_month",month).eq("birthday_day",day);
  $("todayBirthdays").innerHTML=(data||[]).length?(data||[]).map(m=>`<p>🎉 ${m.show_name?safeText(m.display_name):"A member"} — Happy Birthday!</p>`).join(""):"ഇന്ന് പങ്കുവെച്ച ജന്മദിനങ്ങളൊന്നുമില്ല.";
}
async function fillProfile(){
  if(!profile)await ensureProfile();
  const p=profile||{};
  $("displayName").value=p.display_name||"";
  $("birthDate").value=p.birthday_month&&p.birthday_day?`${new Date().getFullYear()}-${String(p.birthday_month).padStart(2,"0")}-${String(p.birthday_day).padStart(2,"0")}`:"";
  $("location").value=p.location||"";$("bio").value=p.bio||"";$("interests").value=p.interests||"";$("pratilipiLink").value=p.pratilipi_link||"";
  Object.entries(privacyFields).forEach(([id,col])=>$(id).checked=p[col]===true);
}

async function saveProfile(e) {
  e.preventDefault();

  if (!session?.user?.id) {
    toast("Please login first.");
    return;
  }

  try {
    const name = document.getElementById("displayName").value.trim();
    const month = document.getElementById("birthdayMonth").value;
    const dayValue = document.getElementById("birthdayDay").value;
    const day = dayValue ? Number(dayValue) : null;

    if (name.length < 2) {
      toast("Please enter your name.");
      return;
    }

    if (day !== null && (day < 1 || day > 31)) {
      toast("Enter a valid birthday day.");
      return;
    }

    const row = {
      id: session.user.id,
      display_name: name,
      birthday_month: month ? Number(month) : null,
      birthday_day: day,
      bio: document.getElementById("bio").value.trim() || null,
      is_public: document.getElementById("showProfile").checked
    };

    const { data, error } = await db
      .from("profiles")
      .upsert(row, { onConflict: "id" })
      .select()
      .single();

    if (error) throw error;

    profile = data;

    const chip = document.getElementById("userChip");
    if (chip) chip.textContent = "💙 " + data.display_name;

    toast("Profile saved successfully! ❤️");

  } catch (error) {
    console.error("Profile save error:", error);
    toast("Save failed: " + error.message);
  }
}
async function loadChat(){
  const {data,error}=await db.from("chat_messages").select("*").order("created_at",{ascending:true}).limit(150);
  if(error){$("chatMessages").textContent=error.message;return}
  renderChat(data||[]);
  if(chatChannel)await db.removeChannel(chatChannel);
  chatChannel=db.channel("lipi-chat-live").on("postgres_changes",{event:"INSERT",schema:"public",table:"chat_messages"},payload=>{
    const box=$("chatMessages");if(box&&!$("chatPage").classList.contains("hidden"))loadChatMessagesOnly();
  }).subscribe();
}
async function loadChatMessagesOnly(){
  const {data}=await db.from("chat_messages").select("*").order("created_at",{ascending:true}).limit(150);
  renderChat(data||[]);
}
function renderChat(rows){
  $("chatMessages").innerHTML=rows.map(m=>`<div class="chat-bubble"><small>${safeText(m.sender_name||"Member")} · ${new Date(m.created_at).toLocaleString()}</small>${safeText(m.message)}</div>`).join("");
  $("chatMessages").scrollTop=$("chatMessages").scrollHeight;
}
async function sendChat(e){
  e.preventDefault();const message=$("chatInput").value.trim();if(!message)return;
  const {error}=await db.from("chat_messages").insert({sender_id:session.user.id,message});
  if(error){toast(error.message);return}$("chatInput").value="";await loadChatMessagesOnly();
}
async function loadWishes(){
  const {data,error}=await db.from("birthday_wishes").select("*").order("created_at",{ascending:false}).limit(100);
  if(error){$("wishList").textContent=error.message;return}
  $("wishList").innerHTML=(data||[]).map(w=>`<article class="wish-card"><strong>🎁 ${safeText(w.recipient_name)}</strong><p>${safeText(w.message)}</p><small class="muted">From ${safeText(w.sender_name||"Member")} · ${new Date(w.created_at).toLocaleDateString()}</small></article>`).join("")||'<p class="empty-state">No wishes yet.</p>';
}
async function postWish(e){
  e.preventDefault();
  const {error}=await db.from("birthday_wishes").insert({sender_id:session.user.id,sender_name:profile?.display_name||"Member",recipient_name:$("wishRecipient").value.trim(),message:$("wishMessage").value.trim()});
  if(error){toast(error.message);return}$("wishForm").reset();toast("Wish posted!");loadWishes();refreshHome();
}
function fillContactForm(){
  $("contactName").value=profile?.display_name||"";
  $("contactEmail").value=session?.user?.email||"";
  $("contactEmailHint").textContent=ADMIN_CONTACT_EMAIL||"Admin email not configured yet.";
}
async function submitContactMessage(e){
  e.preventDefault();
  const status=$("contactStatus");
  status.textContent="Sending...";
  const payload={
    sender_id:session.user.id,
    sender_name:$("contactName").value.trim(),
    sender_email:$("contactEmail").value.trim(),
    category:$("contactCategory").value,
    message:$("contactMessage").value.trim()
  };
  const {error}=await db.from("contact_messages").insert(payload);
  if(error){
    status.textContent="Message could not be sent: "+error.message;
    return;
  }
  $("contactForm").reset();
  fillContactForm();
  status.textContent="Your message has been submitted. Thank you!";
}

$("welcomeLoginBtn").addEventListener("click",()=>showAuth("login"));
$("welcomeSignupBtn").addEventListener("click",()=>showAuth("signup"));
$("backWelcomeBtn").addEventListener("click",showWelcome);
$("showLoginBtn").addEventListener("click",()=>showAuth("login"));
$("showSignupBtn").addEventListener("click",()=>showAuth("signup"));
$("signupForm").addEventListener("submit",registerMember);
$("loginForm").addEventListener("submit",loginMember);
$("logoutBtn").addEventListener("click",logout);
$("profileForm").addEventListener("submit",saveProfile);
$("chatForm").addEventListener("submit",sendChat);
$("wishForm").addEventListener("submit",postWish);
$("contactForm").addEventListener("submit",submitContactMessage);
document.querySelectorAll(".nav-link[data-page]").forEach(b=>b.addEventListener("click",()=>navigate(b.dataset.page)));

async function start(){
  try {
    if(!window.supabase || !db){
      throw new Error("Supabase library or client did not load. Check internet connection and configuration.");
    }
    const {data,error}=await db.auth.getSession();
    if(error) throw error;
    session=data?.session || null;
    if(session){
      await ensureProfile();
      setLoggedInUI();
      navigate("home");
      await refreshHome();
    } else {
      setLoggedInUI();
      showWelcome();
    }
    db.auth.onAuthStateChange((_event,newSession)=>{
      if(newSession && !session){
        session=newSession;
        setTimeout(async()=>{
          try {
            await ensureProfile();
            setLoggedInUI();
            navigate("home");
            await refreshHome();
          } catch(err){ console.error("Auth state update:",err); toast(err.message||"Could not load your account."); }
        },0);
      } else if(!newSession && session){
        session=null; profile=null;
        setLoggedInUI(); showWelcome();
      }
    });
  } catch(error){
    console.error("Startup error:",error);
    showWelcome();
    toast("App connection error: "+(error.message||"Please refresh."));
  }
}
start();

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

  if (!data) return;

  profile = data;

  document.getElementById("displayName").value =
    data.display_name || "";

  document.getElementById("birthdayMonth").value =
    data.birthday_month || "";

  document.getElementById("birthdayDay").value =
    data.birthday_day || "";

  document.getElementById("bio").value =
    data.bio || "";

  document.getElementById("showProfile").checked =
    data.is_public ?? false;
}
