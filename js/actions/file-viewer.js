// File input handlers. Capture provider bytes before resetting an Android picker.
async function handleMediaSelection(input) {
    if (!input.files?.length || input.disabled) return;
    if (!currentRoom || !currentUser?.id) { showToast('Open a chat before selecting photos.', 'info'); return; }
    const room = currentRoom, owner = currentUser.id;
    const previous=typeof mediaPreviewList!=='undefined'&&mediaPreviewTargetRoom===room&&mediaPreviewTargetUser===owner&&document.getElementById('modal-media-preview')?.classList.contains('active')?mediaPreviewList.map(item=>item.file).filter(Boolean):[];
    try{OrbitMediaSource.validate([...previous,...Array.from(input.files)]);}catch(error){showToast(error.message,'error');return;}
    input.disabled = true;
    const progress = document.createElement('div');progress.className = 'orbit-selection-progress';progress.setAttribute('role', 'status');
    document.body?.append(progress);
    try {
        const files = await OrbitMediaSource.capture(input.files, (index, count) => {
            progress.textContent = 'Reading photo ' + index + ' of ' + count + ' from Gallery…';
        }, () => currentRoom === room && currentUser?.id === owner);
        const items = files.map(file => ({ file, name: file.name, type: file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : 'file', size: file.size }));
        const previews = await prepareMediaPreviewItems(items, (index, count) => { progress.textContent = 'Preparing preview ' + index + ' of ' + count + '…'; }, {fast:true});
        if (currentRoom !== room || currentUser?.id !== owner) { previews.forEach(releaseMediaPreviewItem); return; }
        input.value = '';
        openMediaPreviewScreen(previews);
    } catch (error) { showToast(error.message, 'error'); }
    finally { input.disabled = false;progress.remove(); }
}

async function handleDocSelection(input) {
    if (!input.files || input.files.length === 0) return;
    let files;
    const selectionRoomId = currentRoom;
    const selectionUserId = currentUser?.id;
    if (!selectionRoomId || !selectionUserId || currentRoom !== selectionRoomId || currentUser?.id !== selectionUserId) {
        showToast('Open a chat before selecting files.', 'error');
        input.value = '';
        return;
    }
    try { files = await OrbitMediaSource.capture(input.files, undefined, () => currentRoom === selectionRoomId && currentUser?.id === selectionUserId); }
    catch (error) { showToast(error.message, 'error'); return; }
    const queuedItems = files.map(file => {
        const isXlsx = file.name.match(/\.(xlsx|xls|csv)$/i);
        const type = isXlsx ? 'file' : file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : 'file';
        return { file, name: file.name, type, size: file.size };
    });
    try {
        if (typeof queueMediaMessage !== 'function') throw new Error('Background media queue is unavailable.');
        await queueMediaMessage(queuedItems, document.getElementById('msg-input')?.value||'');
    } catch(e) {
        console.warn('Doc queue error:', e);
        if (typeof showToast === 'function') showToast(`Could not queue file: ${e.message || 'Please try again.'}`, 'error');
    }
    input.value = '';
}

async function handleAudioSelection(input) {
    if (!input.files || input.files.length === 0) return;
    try {
        const file = await OrbitMediaSource.snapshot(input.files[0]);
        if (typeof queueMediaMessage !== 'function') throw new Error('Background media queue is unavailable.');
        await queueMediaMessage([{ file, name: file.name || 'Voice message', type: 'audio', size: file.size }], document.getElementById('msg-input')?.value||'');
    } catch (error) {
        showToast(`Could not queue audio: ${error.message || 'Please try again.'}`, 'error');
    }
    input.value = '';
}

function readFileAsDataUrl(file) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.readAsDataURL(file);
    });
}

function formatFileSize(bytes) {
    if (!bytes || isNaN(bytes)) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
}
window.formatFileSize = formatFileSize;

function updateMediaPreviewStrip() {
    const strip = document.getElementById('media-preview-strip');
    if (!strip) return;
    if (pendingAttachments.length === 0) {
        strip.classList.add('hide');
        strip.innerHTML = '';
        return;
    }
    strip.classList.remove('hide');
    strip.innerHTML = pendingAttachments.map((a, idx) => {
        const isImg = a.type === 'image' || (a.url && a.url.startsWith('data:image/'));
        const isVid = a.type === 'video' || (a.url && a.url.startsWith('data:video/'));
        const isAud = a.type === 'audio' || (a.url && a.url.startsWith('data:audio/'));
        const sizeStr = formatFileSize(a.size);
        const nameStr = (typeof escapeHtml === 'function') ? escapeHtml(a.name || 'Attachment') : (a.name || 'Attachment');
        const pct = (typeof a.upload_pct === 'number') ? Math.min(100, Math.max(0, a.upload_pct)) : null;

        let iconOrThumb = '';
        if (isImg) {
            iconOrThumb = `<img src="${a.url}" alt="" style="width:100%; height:100%; object-fit:cover;">`;
        } else if (isVid) {
            iconOrThumb = `<i class="fa-solid fa-film" style="color:var(--accent); font-size:15px;"></i>`;
        } else if (isAud) {
            iconOrThumb = `<i class="fa-solid fa-microphone" style="color:#00E676; font-size:15px;"></i>`;
        } else {
            iconOrThumb = `<i class="fa-solid fa-file" style="color:var(--accent); font-size:15px;"></i>`;
        }

        return `
            <div class="media-preview-chip">
                <div class="media-preview-chip-thumb">
                    ${iconOrThumb}
                </div>
                <div class="media-preview-chip-meta" style="flex:1; min-width:0;">
                    <span class="media-preview-chip-name">${nameStr}</span>
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                        ${sizeStr ? `<span class="media-preview-chip-size">${sizeStr}</span>` : ''}
                        ${pct !== null ? `<span style="font-size:10px; font-weight:700; color:var(--accent);">${pct}%</span>` : ''}
                    </div>
                    ${pct !== null ? `
                        <div style="width:100%; height:3px; background:rgba(128,128,128,0.25); border-radius:2px; overflow:hidden; margin-top:3px;">
                            <div style="width:${pct}%; height:100%; background:var(--accent); border-radius:2px; transition:width 0.2s ease;"></div>
                        </div>
                    ` : ''}
                </div>
                <button type="button" class="btn-reset media-preview-chip-remove touch-fix" onclick="removePendingAttachment(${idx})" title="Remove">
                    <i class="fa-solid fa-xmark"></i>
                </button>
            </div>
        `;
    }).join('');
}

function removePendingAttachment(idx) {
    pendingAttachments.splice(idx, 1);
    updateMediaPreviewStrip();
}


// â”€â”€ Universal Spreadsheet (Excel / CSV) Viewer â”€â”€
async function openXlsxViewer(url, fileName) {
    const modal = document.getElementById('modal-xlsx-viewer');
    const container = document.getElementById('xlsx-table-container');
    const title = document.getElementById('xlsx-title');
    if (title) title.innerText = fileName || 'Spreadsheet';
    if (container) container.innerHTML = '<div style="text-align:center; padding:30px;"><i class="fa-solid fa-spinner fa-spin"></i> Parsing spreadsheet...</div>';
    if (modal) modal.classList.add('active');

    try { await ensureOrbitLibrary('xlsx'); }
    catch (error) { if (container) container.textContent = error.message; return; }
    // SheetJS parses native Excel files and quoted CSV cells correctly.
    fetch(url).then(async response => {
        if (!response.ok) throw new Error(`Download failed (${response.status})`);
        const bytes = await response.arrayBuffer();
        if (typeof XLSX !== 'undefined') {
            const workbook = XLSX.read(bytes, { type: 'array' });
            const sheet = workbook.Sheets[workbook.SheetNames[0]];
            return XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' }).slice(0, 100);
        }
        return new TextDecoder().decode(bytes).split(/\r?\n/).filter(r => r.trim()).slice(0, 100).map(r => r.split(','));
    }).then(rows => {
        if (rows.length === 0) {
            container.innerHTML = '<div style="text-align:center; padding:30px; color:#888;">Empty spreadsheet.</div>';
            return;
        }
        let html = '<table style="width:100%; border-collapse:collapse; font-size:12px; color:#fff;">';
        rows.forEach((row, rIdx) => {
            html += `<tr style="${rIdx === 0 ? 'background:rgba(255,255,255,0.1);font-weight:bold;' : 'border-bottom:1px solid #222;'}">`;
            row.forEach(c => {
                html += `<td style="padding:8px 12px; border:1px solid #333;">${escapeHtml(String(c ?? ''))}</td>`;
            });
            html += '</tr>';
        });
        html += '</table>';
        container.innerHTML = html;
    }).catch(e => {
        container.innerHTML = '<div style="text-align:center; padding:30px; color:#FF453A;">Could not preview spreadsheet. Please download to view.</div>';
    });
}

function closeXlsxViewer() {
    const modal = document.getElementById('modal-xlsx-viewer');
    if (modal) modal.classList.remove('active');
}

// â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

async function handleFileSelect(event, type) {
    const input = event.target;
    if (!input || !input.files || input.files.length === 0) return;
    if (type === 'document') {
        await handleDocSelection(input);
    } else if (type === 'audio') {
        await handleAudioSelection(input);
    } else {
        await handleMediaSelection(input);
    }
}

// ══════════════════════════════════════════════════════════════════════════

// IN-CHAT FILE PREVIEW (PDF / Spreadsheets / Text) (Issue 9)
// ══════════════════════════════════════════════════════════════════════════
let activePdfDocument = null;
let orbitFilePreviewGeneration=0;

async function handleDocumentFilePreview(url, fileName) {
    if (!url) return;
    const request=++orbitFilePreviewGeneration;
    if (typeof resolveMediaUrlForAccess === 'function') {
        url = await resolveMediaUrlForAccess(url) || url;
    }
    if(request!==orbitFilePreviewGeneration)return;
    const lower = (fileName || url).toLowerCase();

    if (lower.endsWith('.pdf')) {
        openPdfViewer(url, fileName);
    } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
        if (typeof openXlsxViewer === 'function') {
            openXlsxViewer(url, fileName);
        } else {
            downloadWithCustomName(url, fileName);
        }
    } else if (/\.(txt|md|json|xml|html?|css|js|ts|log|ya?ml|ini|sql)$/i.test(lower)) {
        showInAppFilePreview(fileName, '<div style="padding:24px;color:#aaa;text-align:center;"><i class="fa-solid fa-spinner fa-spin"></i> Loading preview…</div>');
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`Preview failed (${response.status})`);
            const text = await readOrbitTextPreview(response);
            if(request!==orbitFilePreviewGeneration)return;
            const container = document.getElementById('xlsx-table-container');
            if (container) {
                const pre = document.createElement('pre');
                pre.textContent = text.slice(0, 1_000_000);
                pre.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere;color:#eee;font:13px/1.55 ui-monospace,monospace;padding:16px;margin:0;';
                container.replaceChildren(pre);
            }
        } catch(e) {
            showInAppFilePreview(fileName, '<div style="padding:24px;color:#ddd;text-align:center;">Preview could not be loaded. Use the download button on the attachment.</div>');
        }
    } else if (/\.(zip|docx|pptx)$/i.test(lower)) {
        await previewOfficeOrArchive(url,fileName,lower,request);
    } else if (/\.(rar|7z|gz|tar|doc|ppt)$/i.test(lower)) {
        showInAppFilePreview(fileName, `<div style="padding:28px;color:#ddd;text-align:center;"><i class="fa-solid fa-file-lines" style="font-size:38px;color:var(--accent);"></i><p>This format needs a local preview reader that is not included in this app. Your file stays private; use Download on the attachment to open it.</p></div>`);
    } else {
        showInAppFilePreview(fileName, `<div style="padding:28px;color:#ddd;text-align:center;"><i class="fa-solid fa-file" style="font-size:38px;color:var(--accent);"></i><p>Preview is not supported for this file type yet. Use Download on the attachment.</p></div>`);
    }
    if(request!==orbitFilePreviewGeneration)return;
    const box=document.getElementById('xlsx-table-container');
    if(box&&document.getElementById('modal-xlsx-viewer')?.classList.contains('active')){const download=document.createElement('button');download.type='button';download.className='glass-btn-primary';download.textContent='Download / open original file';download.onclick=()=>downloadWithCustomName(url,fileName||'attachment');box.prepend(download);}
}

function showInAppFilePreview(fileName, contentHtml) {
    const modal = document.getElementById('modal-xlsx-viewer');
    const title = document.getElementById('xlsx-title');
    const container = document.getElementById('xlsx-table-container');
    if (title) title.textContent = fileName || 'File preview';
    if (container) container.innerHTML = contentHtml;
    modal?.classList.add('active');
}
window.handleDocumentFilePreview = handleDocumentFilePreview;

async function openPdfViewer(url, fileName) {
    const modal = document.getElementById('modal-pdf-viewer');
    const title = document.getElementById('pdf-viewer-title');
    const canvas = document.getElementById('pdf-render-canvas');
    const dlBtn = document.getElementById('pdf-download-btn');
    if (!modal || !canvas) return;

    if (title) title.innerText = fileName || 'Document Preview';
    if (dlBtn) dlBtn.onclick = () => downloadWithCustomName(url, fileName);
    modal.classList.add('active');

    try { await ensureOrbitLibrary('pdf'); }
    catch (error) { showToast(error.message, 'error'); return; }
    if (typeof pdfjsLib !== 'undefined') {
        try {
            showToast('Loading PDF preview...', 'info');
            const loadingTask = pdfjsLib.getDocument({url,isEvalSupported:false,enableXfa:false});
            const pdf = await loadingTask.promise;
            activePdfDocument = pdf;
            const page = await pdf.getPage(1);
            const viewport = page.getViewport({ scale: 1.4 });
            canvas.height = viewport.height;
            canvas.width = viewport.width;
            const renderCtx = {
                canvasContext: canvas.getContext('2d'),
                viewport: viewport
            };
            await page.render(renderCtx).promise;
            const pageCountEl = document.getElementById('pdf-page-count');
            if (pageCountEl) pageCountEl.innerText = `Page 1 of ${pdf.numPages}`;
        } catch(pdfErr) {
            console.warn('[Orbit] PDF render error:', pdfErr);
            showToast('Preview unavailable, downloading...', 'info');
            downloadWithCustomName(url, fileName);
            closePdfViewer();
        }
    } else {
        downloadWithCustomName(url, fileName);
        closePdfViewer();
    }
}
window.openPdfViewer = openPdfViewer;

function closePdfViewer() {
    const modal = document.getElementById('modal-pdf-viewer');
    if (modal) modal.classList.remove('active');
    activePdfDocument = null;
}
window.closePdfViewer = closePdfViewer;

// ══════════════════════════════════════════════════════════════════════════
// CUSTOM DOWNLOAD FILENAME PROMPT (Issue 9)
// ══════════════════════════════════════════════════════════════════════════
let pendingDownloadUrl = null;
let pendingDownloadName = null;

function downloadWithCustomName(url, defaultName) {
    if (!url) return;
    pendingDownloadUrl = url;
    pendingDownloadName = defaultName || 'Orbit_Download';

    const modal = document.getElementById('modal-rename-download');
    const input = document.getElementById('rename-download-input');
    if (modal && input) {
        input.value = pendingDownloadName;
        modal.classList.add('active');
        setTimeout(() => { input.focus(); input.select(); }, 120);
    } else {
        // Direct download fallback
        executeDownload(url, pendingDownloadName);
    }
}
window.downloadWithCustomName = downloadWithCustomName;

function closeRenameDownloadModal() {
    const modal = document.getElementById('modal-rename-download');
    if (modal) modal.classList.remove('active');
    pendingDownloadUrl = null;
    pendingDownloadName = null;
}
window.closeRenameDownloadModal = closeRenameDownloadModal;

function confirmRenameDownload() {
    const input = document.getElementById('rename-download-input');
    const chosenName = input?.value.trim() || pendingDownloadName || 'Orbit_Download';
    const url = pendingDownloadUrl;
    closeRenameDownloadModal();
    if (url) {
        executeDownload(url, chosenName);
    }
}
window.confirmRenameDownload = confirmRenameDownload;

async function executeDownload(url, filename) {
    if(window.OrbitDevice){
        let id;const owner=currentUser?.id;
        try{
            const response=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error('File could not be loaded. Reopen the attachment and retry.');
            const blob=await response.blob();if(blob.size>50*1024*1024)throw Error('Files must be 50 MB or smaller.');
            if(currentUser?.id!==owner)return;
            id=await OrbitDevice('startFileExport',{size:blob.size});
            for(let offset=0;offset<blob.size;offset+=48*1024){if(currentUser?.id!==owner)throw Error('Account changed.');const bytes=new Uint8Array(await blob.slice(offset,offset+48*1024).arrayBuffer());await OrbitDevice('writeStickerShare',{id,offset,data:btoa(String.fromCharCode(...bytes))});}
            if(currentUser?.id===owner)await OrbitDevice('finishFileExport',{id,name:filename});
        }catch(error){showToast(error.message||'Could not save this file. Install the latest APK and retry.','error');}
        finally{if(id)await OrbitDevice('cancelStickerShare',{id}).catch(()=>{});}
        return;
    }
    showToast('Downloading file...', 'info');
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

// Map global downloadFile to downloadWithCustomName for universal user renaming
async function downloadFile(url, filename) {
    if (typeof resolveMediaUrlForAccess === 'function') {
        url = await resolveMediaUrlForAccess(url) || url;
    }
    downloadWithCustomName(url, filename);
}
window.downloadFile = downloadFile;

// ══════════════════════════════════════════════════════════════════════════
// MEDIA GALLERY TAB SWITCHING (Issue 6)
// ══════════════════════════════════════════════════════════════════════════

let orbitFileZipLoader;
async function previewOfficeOrArchive(url,name,lower,request){
    showInAppFilePreview(name,'<p role="status">Reading file preview…</p>');
    const box=document.getElementById('xlsx-table-container');
    try{
        if(!globalThis.fflate){orbitFileZipLoader ||= new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='assets/vendor/notes-fflate.js';script.onload=resolve;script.onerror=()=>{orbitFileZipLoader=null;reject(Error('Preview reader unavailable.'));};document.head.append(script);});await orbitFileZipLoader;}
        const response=await fetch(url,{signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('File unavailable');
        const blob=await response.blob();if(blob.size>25*1024*1024)throw Error('This preview supports files up to 25 MB. Download the original to open larger files.');
        const entries=[];let total=0;
        const files=globalThis.fflate.unzipSync(new Uint8Array(await blob.arrayBuffer()),{filter:entry=>{
            if(entries.length>=1000)throw Error('This archive contains too many entries to preview.');
            entries.push(entry.name+' · '+formatFileSize(entry.originalSize));
            const wanted=lower.endsWith('.docx')?entry.name==='word/document.xml':lower.endsWith('.pptx')?/^ppt\/slides\/slide\d+\.xml$/.test(entry.name):false;
            if(wanted){total+=entry.originalSize;if(total>8*1024*1024)throw Error('Document preview is too large. Download the original.');}return wanted;
        }});
        const pre=document.createElement('pre');pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;padding:16px;font:14px/1.7 system-ui';
        if(lower.endsWith('.zip'))pre.textContent=entries.join('\n')||'Empty archive';
        else pre.textContent=Object.keys(files).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map(key=>{
            const xml=new DOMParser().parseFromString(new TextDecoder().decode(files[key]),'application/xml');
            if(xml.querySelector('parsererror'))throw Error('Document text could not be read.');
            return [...xml.getElementsByTagNameNS('*','p')].map(node=>node.textContent).join('\n');
        }).join('\n\n')||'No text found. Download the original to view its full layout.';
        if(request===orbitFilePreviewGeneration)box.replaceChildren(pre);
    }catch(error){if(box&&request===orbitFilePreviewGeneration)box.textContent=error.message||'Preview unavailable. Download the original file.';}
}

async function readOrbitTextPreview(response){
    if(!response.body?.getReader)return (await response.text()).slice(0,1_000_000);
    const reader=response.body.getReader(),decoder=new TextDecoder();let text='',bytes=0;
    try{while(bytes<1_000_000){const {done,value}=await reader.read();if(done)break;const part=value.subarray(0,1_000_000-bytes);bytes+=part.length;text+=decoder.decode(part,{stream:true});}text+=decoder.decode();return text+(bytes>=1_000_000?'\n\n[Preview truncated. Download the original for the complete file.]':'');}
    finally{await reader.cancel().catch(()=>{});}
}
