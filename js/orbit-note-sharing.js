/* Collaboration uses authenticated RPCs; personal offline sync stays owner-scoped. */
const OrbitNoteSharing = (() => {
    let context, panel, rows = [], timer, generation = 0, opened, visible = 60;
    const esc = value => escapeHtml(String(value ?? ''));
    const active = token => token === generation && context?.account();
    const draftKey = (owner,id) => 'orbit-shared-draft-' + owner + '-' + id;
    async function rpc(name,args = {}) {
        const token = generation;
        const client = await ensureSupabase();
        if (!active(token)) throw Error('Account changed. Reopen Notes.');
        const {data,error} = await client.rpc(name,args);
        if (!active(token)) throw Error('Account changed. Reopen Notes.');
        if (error) throw error;
        return data;
    }
    function message(error) {
        if (['PGRST202','42883'].includes(error.code)) return 'Shared Notes needs the server update. Your personal notes are safe.';
        if (error.code === '42501') return 'Your access has changed. Keep your draft as a personal copy.';
        return error.message || 'Connection unavailable. Please retry.';
    }
    function start(config) {
        if (context?.owner === config.owner) return;
        stop(); context = config;
        panel = document.createElement('section'); panel.id = 'notes-shared'; panel.hidden = true;
        panel.setAttribute('aria-label','Shared with me');
        document.getElementById('notes-list').after(panel);
    }
    function show(showing) {
        if (!context) return;
        panel.hidden = !showing;
        document.getElementById('notes-list').hidden = showing;
        clearTimeout(timer);
        if (showing) {visible = 60;void refresh();}
    }
    async function refresh() {
        const token = generation;
        try {
            if (document.hidden) return;
            const result = await rpc('orbit_shared_notes');
            if (!active(token)) return;
            const changed = JSON.stringify(rows) !== JSON.stringify(result || []);
            rows = result || [];
            if (changed || !panel.querySelector('.notes-shared-grid')) render();
        } catch(error) {
            if (active(token)) {
                panel.replaceChildren();
                const text = document.createElement('p'); text.setAttribute('role','status'); text.textContent = message(error);
                const retry = document.createElement('button'); retry.textContent = 'Retry'; retry.onclick = () => void refresh();
                panel.append(text,retry);
            }
        } finally {
            if (active(token) && !panel.hidden) timer = setTimeout(() => void refresh(),15000);
        }
    }
    function render() {
        const query = document.getElementById('notes-search').value.trim().toLocaleLowerCase();
        const matching = rows.filter(({note}) => (note.title + '\n' + note.content).toLocaleLowerCase().includes(query));
        panel.innerHTML = '<p class="notes-shared-intro">Notes your friends share with you. Access is controlled by the owner.</p><div class="notes-shared-grid">' +
            matching.slice(0,visible).map(({note,role,owner_name}) => '<button type="button" class="notes-shared-card" data-shared-id="' + esc(note.id) + '"><span class="notes-shared-role">' +
                (role === 'editor' ? 'Can edit' : 'Can view') + ' · ' + esc(owner_name) + '</span><strong>' + esc(note.title || 'Untitled note') +
                '</strong><span class="notes-shared-excerpt">' + esc(note.content.slice(0,350)) + '</span><small>' + (note.attachments?.length ? note.attachments.length + ' attachments · ' : '') +
                esc(new Date(note.updated_at).toLocaleDateString()) + '</small></button>').join('') + '</div>' +
            (!matching.length ? '<p class="notes-empty">No shared notes here yet. Ask a friend to open a note → Share → Collaborate.</p>' : '');
        if (matching.length > visible) {
            const more = document.createElement('button'); more.className = 'notes-load-more';more.textContent = 'Load more shared notes';
            more.onclick = () => {visible += 60;render();};panel.append(more);
        }
        // Revoked/deleted notes disappear from the server list; their unsent text stays recoverable.
        const prefix = 'orbit-shared-draft-' + context.owner + '-';
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (!key.startsWith(prefix)) continue;
            let draft;
            try {draft = JSON.parse(localStorage.getItem(key));} catch (_) {continue;}
            if (!draft || rows.some(row => row.note.id === draft.noteId)) continue;
            const recovery = document.createElement('button'); recovery.type = 'button'; recovery.className = 'notes-shared-card';
            recovery.textContent = 'Recover unsent draft: ' + (draft.title || 'Untitled note');
            recovery.onclick = async () => {
                try {
                    await context.copy({title:draft.title,content:draft.content});
                    if (context?.account()) {localStorage.removeItem(key);render();showToast('Draft saved as a personal note.','success');}
                } catch(error) {showToast(message(error),'error');}
            };
            panel.append(recovery);
        }
        panel.onclick = event => {
            const id = event.target.closest('[data-shared-id]')?.dataset.sharedId;
            if (id) void open(id);
        };
    }
    async function manage(note) {
        const token = generation;
        if (!context?.account()) return;
        if (note.lockbox) {showToast('Remove the note lock before sharing.','error');return;}
        const sheet = context.dialog('Collaborate on note','<p role="status">Syncing your note…</p>');
        try {
            await context.sync(note.id);
            const client = await ensureSupabase();
            const [members,friends] = await Promise.all([
                rpc('orbit_note_collaborators',{target_id:note.id}),
                client.from('friends').select('user_id,friend_id').eq('status','accepted').or('user_id.eq.' + context.owner + ',friend_id.eq.' + context.owner)
            ]);
            if (!active(token) || !sheet.open) return;
            if (friends.error) throw friends.error;
            const ids = (friends.data || []).map(row => row.user_id === context.owner ? row.friend_id : row.user_id);
            const people = ids.length ? await client.from('user_presence').select('user_id,display_name').in('user_id',ids) : {data:[]};
            if (!active(token) || !sheet.open) return;
            if (people.error) throw people.error;
            const labels = new Map((people.data || []).map(row => [row.user_id,row.display_name || 'Orbit friend']));
            const content = document.createElement('div'); content.className = 'notes-sheet-fields';
            content.innerHTML = '<p>Friends see this same note. Can edit allows text changes; only you control access, attachments and deletion.</p>' +
                '<form data-invite><label>Friend<select name="friend" required><option value="">Choose a friend</option>' +
                ids.map(id => '<option value="' + esc(id) + '">' + esc(labels.get(id) || 'Orbit friend (' + id.slice(0,8) + ')') + '</option>').join('') +
                '</select></label><label>Access<select name="role"><option value="viewer">Can view</option><option value="editor">Can edit</option></select></label>' +
                '<label><input type="checkbox" name="chatInvite" checked> Prepare invitation in chat</label><button class="notes-accent" type="submit">Share note</button></form><div data-members>' +
                (members || []).map(member => '<div class="notes-member"><span>' + esc(member.display_name) + '</span><select aria-label="Access for ' + esc(member.display_name) + '" data-member="' + esc(member.recipient) + '">' +
                    '<option value="viewer"' + (member.role === 'viewer' ? ' selected' : '') + '>Can view</option><option value="editor"' + (member.role === 'editor' ? ' selected' : '') + '>Can edit</option><option value="remove">Remove access</option></select></div>').join('') +
                '</div><p role="status" data-status></p><small>Downloaded copies cannot be remotely erased. Changes require a connection; drafts stay on this device.</small>';
            sheet.querySelector('p[role=status]').replaceWith(content);
            const update = async (member,role,invite=false) => {
                const controls = [...content.querySelectorAll('button,select')]; controls.forEach(el => el.disabled = true);
                try {
                    await rpc('orbit_note_access',{target_id:note.id,member_id:member,access_role:role});
                    if(active(token)&&sheet.open&&invite&&role){sheet.close();if(!(await OrbitNotes.close()))return;const inviteOwner=context.owner;const inviteRoom=await resolveCanonicalRoomId(member,labels.get(member)||'Orbit friend')||getDeterministicDMId(inviteOwner,member);if(currentUser?.id!==inviteOwner)return;await openChatRoom(inviteRoom,labels.get(member)||'Orbit friend',null,false,member);if(currentUser?.id!==inviteOwner||currentRoom!==inviteRoom){showToast('Open your friend’s chat to send the invitation.','info');return;}const input=document.getElementById('msg-input');input.value='Shared '+(note.is_template?'template':'note')+': '+note.title+'\nAccess: '+(role==='editor'?'Can edit':'Read only')+'\nhttps://orbit-messaging.vercel.app/?note='+encodeURIComponent(note.id);input.dispatchEvent(new Event('input',{bubbles:true}));return;}
                    if (active(token) && sheet.open) {sheet.close();void manage(note);}
                } catch(error) {
                    if (active(token) && sheet.open) content.querySelector('[data-status]').textContent = message(error);
                } finally {controls.forEach(el => el.disabled = false);}
            };
            content.querySelector('form').onsubmit = event => {
                event.preventDefault(); const form = event.currentTarget;
                void update(form.elements.friend.value,form.elements.role.value,form.elements.chatInvite.checked);
            };
            content.onchange = event => {
                if (event.target.dataset.member) void update(event.target.dataset.member,event.target.value === 'remove' ? null : event.target.value);
            };
        } catch(error) {
            if (active(token) && sheet.open) sheet.querySelector('p[role=status]').textContent = message(error);
        }
    }
    async function open(id) {
        const token = generation, owner = context.owner;
        const sheet = context.dialog('Shared note','<p role="status">Checking access…</p>');
        let current;
        try {
            const latest = await rpc('orbit_shared_notes');
            if (!active(token) || !sheet.open) return;
            current = latest.find(row => row.note.id === id);
            if (!current) throw Error('This note is no longer shared with you.');
        } catch(error) {
            if (active(token) && sheet.open) sheet.querySelector('p').textContent = message(error);
            return;
        }
        const {note,role,owner_name} = current, key = draftKey(owner,id);
        let draft;
        try {draft = JSON.parse(localStorage.getItem(key) || 'null');} catch (_) {}
        const prior = draft && draft.noteId === id && typeof draft.title === 'string' && typeof draft.content === 'string';
        const mismatch = prior && draft.base !== note.revision;
        const editable = role === 'editor';
        sheet.classList.add('notes-shared-editor');
        const body = document.createElement('div'); body.className = 'notes-shared-paper';
        body.innerHTML = '<p class="notes-shared-role">' + esc(owner_name) + ' · ' + (editable ? 'Can edit' : 'Read only') + '</p>' +
            '<input data-title aria-label="Shared note title" maxlength="180" placeholder="Title"><textarea data-content aria-label="Shared note text" maxlength="5000000"></textarea>' +
            '<div data-media class="notes-shared-media"></div><p data-status role="status"></p><div class="notes-sheet-actions"><button type="button" data-retry>Retry sync</button>' +
            '<button type="button" data-copy>Keep a personal copy</button><button type="button" data-latest hidden>Use latest shared version</button></div>';
        sheet.querySelector('p').replaceWith(body);
        const title = body.querySelector('[data-title]'), content = body.querySelector('[data-content]'), status = body.querySelector('[data-status]');
        title.value = prior ? draft.title : note.title; content.value = prior ? draft.content : note.content;
        title.readOnly = content.readOnly = !editable;
        let blocked = mismatch || !editable, dirty = !!prior, pending, saving, revision = note.revision, assets = [];
        opened = {sheet,flush:() => save()};
        const latestButton = body.querySelector('[data-latest]'); latestButton.hidden = !prior;
        status.textContent = mismatch ? 'The shared note changed. Keep your draft as a personal copy before using the latest version.' : prior ? 'Recovered your draft from this device.' : editable ? 'Changes save automatically.' : 'Only the owner can change your access.';
        body.querySelector('[data-retry]').hidden = !editable;
        function remember() {
            dirty = true; pending = null;
            try {
                localStorage.setItem(key,JSON.stringify({noteId:id,base:revision,title:title.value,content:content.value}));
                status.textContent = blocked ? 'Draft kept on this device. Resolve access or version changes to continue.' : 'Draft saved on this device…';
                return true;
            } catch (_) {
                blocked = true; status.textContent = 'Device storage is full. Keep this screen open and copy your text before leaving.';
                return false;
            }
        }
        async function save() {
            if (!dirty || blocked || !editable || !active(token)) return;
            if (saving) return saving;
            const snapshot = {title:title.value,content:content.value};
            pending ||= crypto.randomUUID(); const mutation = pending;
            saving = (async () => {
                try {
                    const response = await rpc('orbit_edit_shared_note',{target_id:id,mutation_id:mutation,base_revision:revision,patch:snapshot});
                    if (!active(token)) return;
                    if (!response.applied) {
                        blocked = true; latestButton.hidden = false;
                        status.textContent = 'Another person changed this note. Your draft is safe. Keep a personal copy, then use the latest version.';
                        return;
                    }
                    revision = response.receipt_revision || response.note.revision;
                    if (title.value === snapshot.title && content.value === snapshot.content) {
                        dirty = false; pending = null; localStorage.removeItem(key); status.textContent = 'All changes saved';
                    } else {
                        remember(); timerSave = setTimeout(() => void save(),500);
                    }
                } catch(error) {
                    if (!active(token)) return;
                    if (error.code === '42501') {blocked = true; latestButton.hidden = false;}
                    status.textContent = message(error) + ' Your draft is kept on this device.';
                } finally {saving = null;}
            })();
            return saving;
        }
        let timerSave, timerRead;
        async function checkChanges() {
            if (!active(token) || !sheet.open) return;
            try {
                if (!document.hidden && !saving) {
                    const result = await rpc('orbit_shared_notes');
                    if (!active(token) || !sheet.open) return;
                    const latest = result.find(row => row.note.id === id);
                    if (!latest) {
                        blocked = true; title.readOnly = content.readOnly = true;
                        status.textContent = 'The owner removed access or deleted this note. Any unsent draft is kept on this device.';
                    } else if (latest.role !== 'editor') {
                        blocked = true; title.readOnly = content.readOnly = true;
                        status.textContent = dirty ? 'Access is now read only. Keep your draft as a personal copy.' : 'Read only';
                    }
                    if (latest && latest.note.revision !== revision) {
                        if (dirty) {
                            blocked = true; latestButton.hidden = false;
                            status.textContent = 'The shared version changed. Your draft is safe; keep a copy before loading the latest.';
                        } else {
                            revision = latest.note.revision; title.value = latest.note.title; content.value = latest.note.content;
                            status.textContent = 'Updated from ' + latest.owner_name;
                        }
                    }
                }
            } catch (_) { /* Keep the current screen and durable draft when offline. */ }
            finally {if (active(token) && sheet.open) timerRead = setTimeout(() => void checkChanges(),15000);}
        }
        timerRead = setTimeout(() => void checkChanges(),15000);
        title.oninput = content.oninput = () => {
            clearTimeout(timerSave);
            if (remember()) timerSave = setTimeout(() => void save(),650);
        };
        body.querySelector('[data-retry]').onclick = () => void save();
        body.querySelector('[data-copy]').onclick = async () => {
            try {
                await context.copy({title:title.value,content:content.value});
                if (active(token)) {status.textContent = 'Saved a personal copy in Notes.';latestButton.hidden = false;}
            } catch(error) {if (active(token)) status.textContent = message(error);}
        };
        latestButton.onclick = () => {
            if (dirty && !confirm('Discard this local draft and open the latest shared version? Keep a personal copy first if needed.')) return;
            localStorage.removeItem(key); dirty = false; sheet.close(); void open(id);
        };
        sheet.addEventListener('close',() => {
            clearTimeout(timerSave); clearTimeout(timerRead); void save(); assets.forEach(url => URL.revokeObjectURL(url));
            if (opened?.sheet === sheet) opened = null;
        });
        // Download through storage authorization; never expose a public bucket or persistent signed URL.
        const client = await ensureSupabase();
        for (const asset of note.attachments || []) {
            if (!active(token) || !sheet.open) break;
            const holder = document.createElement('div'); holder.textContent = 'Loading ' + asset.kind + '…';
            body.querySelector('[data-media]').append(holder);
            try {
                const {data,error} = await client.storage.from('orbit-note-attachments').download(note.user_id + '/' + asset.id);
                if (error) throw error;
                if (!active(token) || !sheet.open) break;
                const url = URL.createObjectURL(data); assets.push(url);
                const item = document.createElement(asset.kind === 'voice' ? 'audio' : 'img');
                if (item.tagName === 'AUDIO') item.controls = true;
                else {item.alt = 'Shared note ' + asset.kind;item.loading = 'lazy';}
                item.src = url; holder.replaceChildren(item);
            } catch (_) {holder.textContent = 'Attachment unavailable. Reopen this note to retry.';}
        }
    }
    function stop() {
        generation++; clearTimeout(timer); context = null; rows = [];
        opened?.sheet.close(); opened = null; panel?.remove(); panel = null;
        const list = document.getElementById('notes-list'); if (list) list.hidden = false;
    }
    window.addEventListener('online',() => {if (context && panel && !panel.hidden) void refresh();void opened?.flush();});
    window.addEventListener('pagehide',() => void opened?.flush());
    return {start,stop,show,open,search:() => {if (panel && !panel.hidden) render();},manage};
})();
