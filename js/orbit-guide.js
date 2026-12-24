// Shared by the public download page and the bundled app. Keep IDs stable for local ratings.
(() => {
'use strict';
const groups = {
  'In the spotlight': [
    ['messages','Direct messages','Open Chats to message a friend. Check the encryption indicator for the current conversation.'],
    ['calls','Voice and video calls','Tap the phone in a chat to call. Allow the microphone and camera when needed.'],
    ['sharing','Shared notes','Open a note and choose Share → Collaborate. Give a friend permission to view or edit the text.'],
    ['schedule','Scheduled messages','Long-press Send or open formatting → Sch. Pick a future time and follow the pinned countdown.'],
    ['albums','Photo albums','Select multiple photos, review their order, edit captions and swipe through the previews before sending.'],
    ['disappear','Disappearing messages','Set a timer in chat. A countdown shows when the message will expire. Recipients may still keep copies.'],
    ['money','Debts and expenses','Open Notes → My Debts or Expenses to track payments, daily spending and monthly budgets in INR.'],
    ['code','Run code in Notes','Create a code note to run supported Python or HTML and view the result full screen.']
  ],
  'Chats & calls': [
    ['groups','Group conversations','Create a group from Groups, choose members and manage invitations.'],
    ['global','Global chat','Open Global to join a wider conversation. Other people can see what you post.'],
    ['self','Note to Self','Use your own chat for messages and files you want to keep handy.'],
    ['format','Text formatting','Tap Aa for bold, italic, strikethrough and code. Enter adds a line. Ctrl or Command + Enter sends on a keyboard.'],
    ['actions','Message actions','Hold a message for available actions such as reply, copy, forward, edit or delete. Options depend on ownership and message type.'],
    ['select','Select messages','Open the chat menu → Select messages to work with several messages at once.'],
    ['receipts','Message info','Hold a message and open Message Info to check delivery and read details where available.'],
    ['delete','Delete a message','Choose Delete for Me or, where available, Delete for Everyone. Copies already saved elsewhere can remain.'],
    ['historyClear','Clear history','Use Clear Chat History in the conversation menu. Read the confirmation before removing messages.'],
    ['forward','Forward and share','Choose Forward, check the preview and pick a destination. Share Externally sends supported content to another app.'],
    ['reactions','Emoji reactions','Hold a message to react. Check Activity to see who reacted to yours.'],
    ['polls','Polls','Use the attachment menu to ask a question and collect votes.'],
    ['search','Find a message','Use the magnifier in a chat to search the conversation.'],
    ['gallery','Media gallery','Open the chat menu → Media Gallery to revisit shared media.'],
    ['location','Share a location','Use the attachment menu to send a map location. Review it before sharing.'],
    ['tools','Flashlight','Tap the widget and swipe on the beam or touch the vertical bar to adjust supported rear lights. Open Check support to see the level count and compare Low and High on adjustable phones. Use Turn off to switch off. If Android only offers on/off, tap Check support for details or select Screen light and swipe on the white display to adjust it. On compatible Android 15+ phones, Camera dimmer opens the camera with your permission while the card is visible. It saves no images and turns off when closed.'],
    ['tools','Home screen widgets','On Android, hold an empty space on Home, choose Widgets, then Orbit. Add clocks, tools, live readings or shortcuts. Colours follow the phone theme. Tap a photo tile to choose a picture.'],
    ['voice','Voice commands','Tap the Home microphone to open tools by voice. Tap again or say “Orbit stop listening” to stop. In Settings → Voice assistant, enable minimized listening for a persistent Android notification. Say “Orbit message Alex saying Hello”, check the recipient, then say “Orbit send message”. Say “Orbit, open notes” or “Orbit, open expenses”.'],
    ['voice','Voice messages','Use the microphone beside the composer to record audio and play voice notes in chat.'],
    ['viewonce','View once','Select the one-time option on eligible media. It limits reopening in Orbit but cannot prevent external recording.'],
    ['remind','Countdown controls','Change the send time, send now, send a reminder or cancel. Collapse or hide the countdown to save space.'],
    ['calendarSend','Scheduled message list','Check scheduled items in Notes or Calendar and return to the conversation to manage them.'],
    ['drafts','Resume a conversation','Orbit can restore recent chats, cached history and saved drafts after unlock on the same device.'],
    ['mute','Quiet conversations','Use Mute on supported conversation notifications to silence alerts.'],
    ['calllog','Call records','Look for call cards in chat to review previous calls. Android incoming call controls depend on your notification permissions.']
  ],
  'Photos & stickers': [
    ['contactCard','Share a contact','Choose Contact in the chat attachment menu to send a contact card. Share other people’s details only with permission.'],
    ['files','Documents and files','Use + in chat, or share from Android Files or Gallery to Orbit. Choose a conversation and review the attachment.'],
    ['quality','Upload quality','Settings → Media quality switches between smaller uploads and original files.'],
    ['edit','Crop and rotate','Open a photo in the send preview to adjust the frame, rotate it or apply a filter.'],
    ['ink','Draw on a photo','Use the pen to choose a colour and brush size. Undo strokes before sending.'],
    ['layers','Text, stickers and overlays','Place text, emoji or another image on a photo. Move and resize layers before applying edits.'],
    ['photo','Full-screen viewer','Tap a photo to zoom, download, copy or share where permitted.'],
    ['emoji','Emoji picker','Tap the smiley to browse categories, search or reuse recent emoji. Emoji-only messages get a larger display.'],
    ['gboard','Gboard media','On compatible Android keyboards, insert GIFs or Emoji Kitchen stickers and review before sending.'],
    ['gif','GIFs','Use the GIF tab for recent animations. Online search depends on provider availability.'],
    ['stickers','Sticker studio','Create stickers from supported images or animations. Add captions, draw and trim clips.'],
    ['packs','Sticker collections','Browse packs, recent items and favourites. Hold a sticker to see available actions.']
  ],
  'People & alerts': [
    ['profile','Profiles','Tap a name in chat to see the public profile, photo, username and connection status. Edit your own from Home.'],
    ['friends','Friend requests','Search by exact @username or email. Accept or decline requests from Activity and remove friends from Friends.'],
    ['inbox','Activity inbox','Tap the bell for unread items, messages, reactions, friend updates and alerts. Filter by person or mark items read.'],
    ['alert','Personal alerts','In Activity, search for someone to send a short alert. Alerts are separate from encrypted chat.'],
    ['push','Notification controls','Settings → Notifications manages message alerts, previews and sounds. Android delivery depends on device settings.'],
    ['reply','Notification actions','On supported Android devices reply, mark as read or mute from the notification.'],
    ['invite','Invite friends','Use Settings → Invite to share the Android download and feature guide, copy an invite or show a QR code.'],
    ['block','Block a user','Open the chat menu and select Block User to restrict contact.'],
    ['groupPrivacy','Group privacy','Choose who can add you to groups in Settings → Privacy & data.']
  ],
  'Notes & planning': [
    ['create','Note tools','Tap New note to choose a tool. Use the editor for headings, bold, lists, quotes, code, highlights and undo.'],
    ['check','Checklists','Tick completed tasks to move them below pending tasks. Use the flag for priority, reorder and delete.'],
    ['organize','Search and organise','Find notes with search, labels and filters. Switch views, pin favourites, or use Personal and Work.'],
    ['templates','Templates and papers','Start with a template and customise note colours, backgrounds or the Notes home wallpaper.'],
    ['mind','Mind maps','Add child branches, change colours, fold topics, zoom, fit the map or remove branches with undo.'],
    ['sketch','Drawing','Open Draw to sketch with different pens, widths and colours. Undo changes before saving.'],
    ['scan','Images and OCR','Attach photos, crop or rotate, zoom in and extract text from supported images. Check recognised text for mistakes.'],
    ['record','Audio notes','Allow microphone access to add a voice recording to a note.'],
    ['due','Reminders','Pick a date and time for a note. Use repeat or snooze and review the reminder in Calendar.'],
    ['google','Google Calendar','On Android, choose a synced Google calendar to see its events in Orbit. Calendar access is optional. Orbit reads events locally and never uploads them. Save changes in the calendar app. Imported copies stay separate.'],
    ['shareRights','Collaboration controls','Look under Shared with me for invitations. Owners can change access or remove collaborators.'],
    ['privacyNote','Note locks','Use a lock on supported private notes. Remove collaborators before locking a shared note.'],
    ['history','Autosave and history','Personal notes save on this device and sync when available. Review history and check for conflict copies.'],
    ['trash','Archive and trash','Move old notes out of the main list. Check Trash for recoverable items before deleting permanently.'],
    ['transfer','Import and export','Use the Notes menu to export documents or import supported files, including compatible Google Keep exports.'],
    ['syntax','Code editor','Paste code for language detection and syntax colours. Select a language manually and jump to a line to inspect errors.'],
    ['output','Output windows','Choose full screen or a browser where supported. Python supports a subset of Tkinter controls. Desktop libraries may be unavailable.']
  ],
  'Money & tools': [
    ['pay','Repayment history','Filter I owe or Owed to me, log an early or partial payment and undo mistakes. Paid balances show zero.'],
    ['expense','Daily expenses','Record a date, amount, category, payment method and small or major purchase. Search or filter past entries.'],
    ['insights','Budgets and insights','Compare monthly spending with your budget. Use Calendar and Insights for daily totals and breakdowns.'],
    ['financeExport','Financial exports','Use export in Debts or Expenses for spreadsheets, CSV or PDF. Keep downloaded copies private.'],
    ['world','World clocks','Open Clock and add a city to compare local times.'],
    ['alarm','Alarms','Set the time, label, weekdays or custom days. Preview tones, snooze or stop. Android also offers phone sounds.'],
    ['time','Stopwatch and timer','Open Clock to measure laps or start a countdown. Background ringing depends on permissions and platform.'],
    ['dates','Calendar','Browse dates, events and reminders alongside upcoming scheduled sends.'],
    ['math','Calculator','Switch to full screen, pinch or tap A− and A+ for number size. Review history and use scientific functions.'],
    ['convert','Unit and date calculators','Open calculator settings to switch to Unit Converter or Date Calc.'],
    ['compass','Compass and level','Check direction, tilt, coordinates or elevation where device sensors and permissions allow.'],
    ['weather','Local weather','Open the Home forecast for conditions, humidity and air quality where available. Tap the companion to explore surprises.'],
    ['news','News and trending','Browse news by topic. Switch Trending between world, India and other available country feeds.'],
    ['market','Markets','Search companies in News → Markets. Explore charts and research where available. BSE data can be end of day.']
  ],
  'Personalisation & safety': [
    ['bubbles','Bubble appearance','Open the chat menu and compare balanced, blue, green or high-contrast message bubbles.'],
    ['wallpaper','Chat themes','Settings → Chat wallpaper offers Lunar, Fern, Café and more. Preview zoom and dimming or use your own image.'],
    ['surface','Light, dark and accent colours','Switch theme in Settings. Open Appearance for home wallpaper, accent colours, Fast and Frosted surfaces.'],
    ['motion','Reduce motion','Use Appearance to reduce motion in animated GIFs and stickers.'],
    ['nav','Custom navigation','Hold and drag tabs to reorder. In Navigation, hide unused tabs, change position or reset the order.'],
    ['pin','App lock','On Android, manage the app PIN in Privacy & data. Biometric unlock requires compatible device security.'],
    ['backup','Encrypted chat backup','In Privacy & data, export chats and media or privately open a backup. Keep the backup password safe.'],
    ['updates','Android updates','Settings → Updates checks for a new build. Compatible versions use smaller patches. Install a verified download now or later.'],
    ['install','Download reminders','Choose Later after an Android update downloads. Orbit can remind you to finish installing if notifications are allowed.'],
    ['help','Help and policies','Use Settings to read the privacy policy, terms and conditions, or send the Orbit administrator a short question.'],
    ['admin','Administrator tools','Only the designated administrator can review usage, manage inactive accounts and access storage cleanup.'],
    ['account','Account controls','Open your profile to manage details or request account deletion. Use Contact admin for privacy questions.']
  ]
};

const policies = {
  privacy: ['Privacy Policy', [
    ['Who runs Orbit','Riva Technologies operates Orbit Messenger for Android and the web. This policy covers the app, download page and feature guide. For privacy, access, correction or deletion requests, sign in and choose Settings → Contact admin.'],
    ['Your account and profile','Orbit uses your sign-in email, account ID and session to authenticate you. You can add a name, @username, photo and bio. Other users may find your account by username or exact email and see profile information and activity status. Orbit stores friendships, blocks, group memberships, invitations and activity records to connect people.'],
    ['Conversations and calls','Orbit processes messages, files, reactions, polls, scheduled sends, delivery times, call signalling and participant IDs. Check the encryption indicator in each chat. Encryption of a conversation does not make your public profile, Global posts, personal alerts, message routing data or call records private from the service. Participants can copy content. Audio and video calls use network connections which can expose network addresses to peers or relay services.'],
    ['Notes and financial records','Orbit stores notes, attachments, reminders, debt and expense entries locally and syncs supported records to your account. These records do not automatically have chat encryption. Collaborators receive the content you share. Removing access cannot recall copies. Exports and backups remain wherever you save them.'],
    ['Google Calendar','With Android calendar permission, Orbit lists visible Google calendars and displays events from the one you select on this phone. Orbit stores its identifier locally and does not upload those events. Disconnect in Calendar or revoke access in Android Settings.'],
    ['Voice commands','Speech recognition is optional. Hands-free recognition runs locally after downloading an English model from alphacephei.com, which receives your IP address. One-command mode uses your speech service. Your device or browser speech service may process audio online. Orbit does not save command audio. With minimized listening enabled, a pending request stays in memory for up to one minute.'],
    ['Device access','Camera, microphone, selected files and photos support calls, recordings, scanning and sharing. Location and sensor readings support weather, maps and compass tools. Location providers can receive coordinates or use your IP address to estimate an area. You can revoke permissions in Android or browser settings. Features that rely on them may stop working.'],
    ['Alerts and local storage','Orbit uses push subscriptions, device tokens and notification settings to deliver alerts and calls. Previews may appear on the lock screen. Local storage, cookies and device databases keep sessions, cached chats, drafts, preferences and offline work. Feature ratings stay in this browser or app installation. Clearing app data may erase unsynced changes.'],
    ['Service providers','Supabase provides sign-in, database, file storage and backend functions. Vercel serves the site, GitHub hosts releases and Google Firebase Cloud Messaging delivers Android pushes. These services can process network addresses, device data and the information necessary to handle a request. Orbit administrators can review usage metrics and manage accounts and storage.'],
    ['Optional services','Weather and location lookups can use Open-Meteo, BigDataCloud and IP lookup providers. GIF searches, maps, sign-in, calendar drafts, news, market widgets, code previews and external links may send your queries, selected content or network details to providers such as GIPHY, Google, OpenStreetMap and TradingView. Content delivery networks serve some web resources. Providers may process data in other countries. Review what you share before opening external services.'],
    ['Retention and deletion','Account and synced records can remain until you delete them, a configured expiry runs or an administrator removes them. Delivery records, service logs and backups can persist longer. In your profile, choose Delete Account to request deletion. For follow-up, contact admin before losing access. Deleting the app does not delete your server account or copies held by recipients.'],
    ['Your choices','Adjust alert previews, group invitations and app lock where available. Use the Notes export and chat backup tools to keep copies. For a question, send a short request through Contact admin. This creates a service-readable alert in both activity histories. Do not send passwords, PINs or recovery keys.']
  ]],
  terms: ['Terms & Conditions', [
    ['Using Orbit','Riva Technologies provides Orbit Messenger for communication, collaboration and personal organisation. Review these terms and the Privacy Policy before use. Use the service only if you can agree to these terms and have any permission required from a parent or guardian.'],
    ['Account responsibility','Use accurate account details, protect sign-in codes, and keep recovery information safe. Do not impersonate others or share access without permission. Contact admin if you believe your account is compromised.'],
    ['Responsible use','Do not harass, threaten, exploit, spam or defraud others. Do not share unlawful material, intimate content without consent or files you have no right to distribute. Do not spread malware, bypass access controls or disrupt the service.'],
    ['Your content','You retain your rights to your content. You allow Orbit to store, process, transmit and display it as needed to operate the features you choose. Obtain permission before sharing personal data or recordings. People you invite to edit can change shared content.'],
    ['Safety and moderation','Orbit administrators may limit access, remove content or suspend accounts to address abuse, security threats, storage limits or legal requirements. Contact admin to report a problem or ask for review.'],
    ['Availability and backups','Delivery, background calls, alarms and scheduled actions depend on connectivity, device settings and service availability. Do not rely on Orbit for emergency communication. Keep independent backups of important material. Software updates can change features and supported devices.'],
    ['Optional tools','Markets, weather and news rely on third parties and may be delayed or inaccurate. Budget and debt tools track your entries and do not provide financial advice or move money. Run only code you trust. External services have their own policies and terms.'],
    ['Leaving Orbit and updates','You can stop using Orbit and request account deletion from your profile. Review the date on this page for changes. These terms do not limit rights that cannot be waived under applicable law. For questions or concerns use Settings → Contact admin.']
  ]]
};
const items=Object.entries(groups).flatMap(([group,rows])=>rows.map(([id,title,body])=>({id,title,body,group})));
const topics={messages:'Chats & calls',calls:'Chats & calls',sharing:'Notes & planning',schedule:'Chats & calls',albums:'Photos & stickers',disappear:'Chats & calls',money:'Money & tools',code:'Notes & planning'};
const names={features:'Explore Orbit',privacy:'Privacy Policy',terms:'Terms & Conditions',contact:'Contact admin'};
function catalogue(root,owner){
  const key='orbit_feature_stars_v1:'+owner;
  let stars={};
  try{stars=JSON.parse(localStorage.getItem(key))||{}}catch{}
  root.innerHTML=`<div class="og-tools">
    <input type="search" placeholder="Search features, e.g. reminders" aria-label="Search features">
    <div><select aria-label="Feature category"><option value="">All categories</option>${Object.keys(groups).map(g=>'<option>'+g+'</option>').join('')}</select>
    <select aria-label="Sort features"><option value="top">Top picks</option><option value="high">My highest rated</option><option value="low">My lowest rated</option><option value="az">A to Z</option></select></div></div>
    <p class="og-hint">Top picks are selected by Orbit. Rate a feature to rank it on this device. Unrated items appear last when sorting by rating.</p>
    <output aria-live="polite"></output><div class="og-rows"></div>`;
  const input=root.querySelector('input'),[category,order]=root.querySelectorAll('select'),list=root.querySelector('.og-rows'),status=root.querySelector('output');
  function draw(keep){
    const query=input.value.trim().toLowerCase().split(/\s+/);
    const rows=items.filter(f=>(!category.value||category.value===f.group||category.value===topics[f.id])&&query.every(q=>(f.title+' '+f.body+' '+f.group).toLowerCase().includes(q)));
    if(order.value==='az')rows.sort((a,b)=>a.title.localeCompare(b.title));
    if(['high','low'].includes(order.value)){
      const dir=order.value==='high'?-1:1;
      rows.sort((a,b)=>Number(!!stars[b.id])-Number(!!stars[a.id])||dir*((stars[a.id]||0)-(stars[b.id]||0)));
    }
    status.textContent=rows.length?rows.length+' of '+items.length+' features':'No matches. Try another keyword or category.';
    list.replaceChildren();
    let previous='';
    for(const f of rows){
      if(order.value==='top'&&!category.value&&previous!==f.group){
        const h=document.createElement('h3');h.textContent=previous=f.group;list.append(h);
      }
      const row=document.createElement('details');
      row.dataset.feature=f.id;row.open=f.id===keep;
      const n=stars[f.id]||0;
      row.innerHTML=`<summary><span>${f.title}</span><small>${n?n+' ★':'＋'}</small></summary><p>${f.body}</p>
      <div class="og-rating" role="group" aria-label="Rate ${f.title}">${[1,2,3,4,5].map(i=>'<button type="button" data-n="'+i+'" aria-label="'+i+' out of 5" aria-pressed="'+(n===i)+'">'+(i<=n?'★':'☆')+'</button>').join('')}${n?'<button type="button" data-n="0">Clear</button>':''}</div>`;
      list.append(row);
    }
  }
  input.oninput=category.onchange=order.onchange=()=>draw();
  list.onclick=e=>{
    const btn=e.target.closest('button[data-n]');if(!btn)return;
    const id=btn.closest('details').dataset.feature,n=Number(btn.dataset.n);
    if(n)stars[id]=n;else delete stars[id];
    let saved=true;
    try{localStorage.setItem(key,JSON.stringify(stars))}catch{saved=false}
    draw(id);
    const active=list.querySelector('[data-feature="'+id+'"]');
    active.querySelector('[data-n="'+(n||1)+'"]').focus({preventScroll:true});
    active.scrollIntoView({block:'nearest'});
    if(!saved)status.textContent='Storage unavailable. Ratings last until you close this guide.';
  };
  draw();
}
function contact(root,owner){
  // Same primary account ID as the verified administrator in the storage migration.
  const admin='dbf4c8c2-af2f-4aea-a317-a63773fb8e6b';
  if(owner===admin){root.textContent='You are the Orbit admin. Incoming requests appear in Activity → Alerts.';return}
  if(!owner){root.textContent='Sign in to Orbit to contact the administrator.';return}
  root.innerHTML=`<form><p>Send an account or privacy request to the Orbit administrator. This is an alert, visible in both activity histories and potentially notification previews. Leave out secrets and sensitive details.</p>
  <label>Your request<textarea required maxlength="210" rows="5" placeholder="I have a question about…"></textarea></label>
  <button type="submit">Send to admin</button><output role="status"></output></form>`;
  const form=root.querySelector('form'),input=form.querySelector('textarea'),btn=form.querySelector('button'),status=form.querySelector('output');
  let mutation=crypto.randomUUID();
  input.oninput=()=>{mutation=crypto.randomUUID()};
  form.onsubmit=async e=>{
    e.preventDefault();
    if(btn.disabled||!input.value.trim()||currentUser?.id!==owner)return;
    btn.disabled=input.disabled=true;
    status.textContent='Sending…';
    try{
      const client=await ensureSupabase();
      if(currentUser?.id!==owner||!form.isConnected)return;
      const result=await client.rpc('orbit_send_alert',{person:admin,content:'Orbit support · '+input.value.trim(),mutation});
      if(result.error)throw result.error;
      input.value='';status.textContent='Sent. Check Activity for replies.';btn.textContent='Sent';
    }catch{
      status.textContent='Could not send. Check your connection and retry after 30 seconds. Alert limits and blocks apply.';
      btn.disabled=input.disabled=false;
    }
  };
}
function render(root,page,owner){
  if(page==='features')return catalogue(root,owner);
  if(page==='contact')return contact(root,owner);
  const [,sections]=policies[page];
  root.innerHTML='<p class="og-hint">Orbit Messenger · Updated 17 December 2026</p>'+sections.map(([title,body])=>'<h3>'+title+'</h3><p>'+body+'</p>').join('');
}
window.openOrbitGuide=page=>{
  const dialog=document.createElement('dialog');
  dialog.className='og-dialog';dialog.setAttribute('aria-label',names[page]);
  dialog.innerHTML='<header><h2>'+names[page]+'</h2><button type="button" aria-label="Close">×</button></header><div class="og"></div>';
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);
  render(dialog.querySelector('.og'),page,typeof currentUser==='undefined'?'':currentUser?.id);
  dialog.showModal();
};
const standalone=document.querySelector('[data-orbit-page]');
if(standalone)render(standalone,standalone.dataset.orbitPage,'visitor');
})();
