const staticTracks = [
    'music/ميل على بلدي.mp3',
    'music/xkt_Gkne_cs.mp3',
    'music/Senuora-Saint.Levant-MaTb3aa.Com.mp3',
    'music/Mahrgan.Asmy.Msharf.5asmy-MaTb3aa.Com.mp3',
    'music/CIMA-ALI.LOKA-MaTb3aa.Com.mp3',
    'music/Albumaty.Com_mhmwd_matmd_khms_rgalt.mp3',
    'music/Albumaty.Com_krym_krstyanw_mhrgan_astkblw_ghdany.mp3',
    'music/Albumaty.Com_byg_sam_mwlaty 2.mp3',
    'music/Albumaty.Com_blty_alw.mp3',
    'music/Albumaty.Com_asam_sasa_mhrgan_ana_abn_abwya_w_amy_-_ma_hmw_altykha.mp3',
    'music/Albumaty.Com_ali_lwka_mtkhafysh_yama.mp3',
];

const audio = document.getElementById('audio-player');
const playlistEl = document.getElementById('playlist');
const prevBtn = document.getElementById('prev-btn');
const nextBtn = document.getElementById('next-btn');
const shuffleBtn = document.getElementById('shuffle-btn');
const repeatBtn = document.getElementById('repeat-btn');
const searchInput = document.getElementById('search-input');
const currentTrackDisplay = document.getElementById('current-track');
const fileUpload = document.getElementById('file-upload');
const uploadBtn = document.getElementById('upload-btn');
const urlInput = document.getElementById('url-input');
const addUrlBtn = document.getElementById('add-url-btn');
const playlistSelect = document.getElementById('playlist-select');
const createPlaylistBtn = document.getElementById('create-playlist-btn');
const renamePlaylistBtn = document.getElementById('rename-playlist-btn');
const allTracksEl = document.getElementById('all-tracks');

let currentTrackIndex = 0;
let shuffleMode = false;
let repeatMode = false;
let allTracks = [];
let currentTracks = [];
let playlistItems = [];
let allTracksItems = [];
let currentPlaylistId = null;
let db;

const dbName = 'MusicPlayerDB';
const dbVersion = 3;
const trackStoreName = 'tracks';
const playlistStoreName = 'playlists';
const keyPath = 'fileName';

function openDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(dbName, dbVersion);
        request.onerror = (event) => reject(event.target.error);
        request.onsuccess = (event) => resolve(event.target.result);
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (event.oldVersion < 1) {
                db.createObjectStore(trackStoreName, { keyPath });
            }
            if (event.oldVersion < 2) {
                db.createObjectStore(playlistStoreName, { keyPath: 'id', autoIncrement: true });
            }
        };
    });
}

async function storeTrack(fileName, blob) {
    const transaction = db.transaction(trackStoreName, 'readwrite');
    const store = transaction.objectStore(trackStoreName);
    await new Promise((resolve, reject) => {
        const request = store.add({ [keyPath]: fileName, blob });
        request.onsuccess = resolve;
        request.onerror = reject;
    });
}

async function getAllDynamicTracks() {
    const transaction = db.transaction(trackStoreName, 'readonly');
    const store = transaction.objectStore(trackStoreName);
    return await new Promise((resolve) => {
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve([]);
    });
}

async function deleteTrack(fileName) {
    const transaction = db.transaction(trackStoreName, 'readwrite');
    const store = transaction.objectStore(trackStoreName);
    await new Promise((resolve, reject) => {
        const request = store.delete(fileName);
        request.onsuccess = resolve;
        request.onerror = reject;
    });
}

async function getAllPlaylists() {
    const transaction = db.transaction(playlistStoreName, 'readonly');
    const store = transaction.objectStore(playlistStoreName);
    return await new Promise((resolve) => {
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve([]);
    });
}

async function addPlaylist(name) {
    const transaction = db.transaction(playlistStoreName, 'readwrite');
    const store = transaction.objectStore(playlistStoreName);
    return await new Promise((resolve, reject) => {
        const request = store.add({ name, tracks: [] });
        request.onsuccess = () => resolve(request.result);
        request.onerror = reject;
    });
}

async function updatePlaylist(id, updates) {
    const current = await getPlaylistById(id);
    const transaction = db.transaction(playlistStoreName, 'readwrite');
    const store = transaction.objectStore(playlistStoreName);
    await new Promise((resolve, reject) => {
        const request = store.put({ id, ...current, ...updates });
        request.onsuccess = resolve;
        request.onerror = reject;
    });
}

async function getPlaylistById(id) {
    const transaction = db.transaction(playlistStoreName, 'readonly');
    const store = transaction.objectStore(playlistStoreName);
    return await new Promise((resolve) => {
        const request = store.get(id);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
    });
}

function getFileName(path) {
    return decodeURIComponent(path.split('/').pop());
}

async function loadAllTracks() {
    allTracks = staticTracks.map((path, index) => ({
        type: 'static',
        index,
        path,
        fileName: getFileName(path)
    }));

    const dynamicTracks = await getAllDynamicTracks();
    dynamicTracks.forEach((track) => {
        allTracks.push({
            type: 'dynamic',
            index: allTracks.length,
            fileName: track.fileName,
            blob: track.blob
        });
    });

    allTracks.forEach((t, i) => { t.index = i; });
}

async function loadPlaylistsSelect() {
    const playlists = await getAllPlaylists();
    playlistSelect.innerHTML = '<option value="all">All Tracks</option>';
    playlists.forEach(pl => {
        const option = document.createElement('option');
        option.value = pl.id;
        option.textContent = pl.name;
        playlistSelect.appendChild(option);
    });
    playlistSelect.value = currentPlaylistId || 'all';
    renamePlaylistBtn.disabled = currentPlaylistId === null;
}

async function loadCurrentPlaylist() {
    playlistEl.innerHTML = '';
    playlistItems = [];

    if (currentPlaylistId === null) {
        currentTracks = [...allTracks];
    } else {
        const playlist = await getPlaylistById(currentPlaylistId);
        if (!playlist) return;
        currentTracks = playlist.tracks.map(fn => allTracks.find(t => t.fileName === fn)).filter(t => t);
    }

    currentTracks.forEach((track) => {
        const li = document.createElement('li');
        const name = track.fileName;
        li.textContent = name;
        li.dataset.index = currentTracks.indexOf(track);
        li.dataset.type = track.type;
        li.dataset.fileName = name;
        li.addEventListener('click', () => playTrack(parseInt(li.dataset.index)));

        if (currentPlaylistId !== null) {
            const removePlBtn = document.createElement('button');
            removePlBtn.classList.add('remove-playlist-btn');
            removePlBtn.textContent = 'Remove from Playlist';
            removePlBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                removeFromPlaylist(track.fileName);
            });
            li.appendChild(removePlBtn);
        }

        if (track.type === 'dynamic') {
            const removeBtn = document.createElement('button');
            removeBtn.classList.add('remove-btn');
            removeBtn.textContent = 'Remove';
            removeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                removeTrack(track.fileName, li);
            });
            li.appendChild(removeBtn);
        }

        playlistEl.appendChild(li);
        playlistItems.push(li);
    });

    updatePlaylistDisplay();
    if (currentTrackIndex >= currentTracks.length) currentTrackIndex = 0;
    playTrack(currentTrackIndex);
}

function loadAllTracksList() {
    allTracksEl.innerHTML = '';
    allTracksItems = [];
    allTracks.forEach((track) => {
        const li = document.createElement('li');
        li.textContent = track.fileName;
        li.dataset.fileName = track.fileName;

        // Create a container for playlist selection and add button
        const addContainer = document.createElement('div');
        addContainer.style.display = 'flex';
        addContainer.style.gap = '5px';
        addContainer.style.alignItems = 'center';

        // Create playlist selector
        const playlistSelector = document.createElement('select');
        playlistSelector.classList.add('playlist-selector');
        
        // Create add button
        const addBtn = document.createElement('button');
        addBtn.classList.add('add-btn');
        addBtn.textContent = 'Add to Playlist';
        
        // Populate playlist selector
        populatePlaylistSelector(playlistSelector).then(() => {
            addBtn.addEventListener('click', () => {
                const selectedPlaylistId = playlistSelector.value;
                if (selectedPlaylistId && selectedPlaylistId !== 'all') {
                    addToPlaylist(track.fileName, parseInt(selectedPlaylistId));
                }
            });
        });

        addContainer.appendChild(playlistSelector);
        addContainer.appendChild(addBtn);
        li.appendChild(addContainer);

        allTracksEl.appendChild(li);
        allTracksItems.push(li);
    });
}

async function populatePlaylistSelector(selector) {
    const playlists = await getAllPlaylists();
    selector.innerHTML = '<option value="all">Select Playlist</option>';
    playlists.forEach(pl => {
        const option = document.createElement('option');
        option.value = pl.id;
        option.textContent = pl.name;
        selector.appendChild(option);
    });
}

async function addToPlaylist(fileName, playlistId) {
    const playlist = await getPlaylistById(playlistId);
    if (!playlist) return;
    
    if (!playlist.tracks.includes(fileName)) {
        playlist.tracks.push(fileName);
        await updatePlaylist(playlistId, { tracks: playlist.tracks });
        alert(`Added "${fileName}" to "${playlist.name}"`);
        
        // If we're currently viewing this playlist, refresh it
        if (currentPlaylistId === playlistId) {
            await loadCurrentPlaylist();
        }
    } else {
        alert('This track is already in the playlist');
    }
}

async function removeFromPlaylist(fileName) {
    if (currentPlaylistId === null) return;
    const playlist = await getPlaylistById(currentPlaylistId);
    playlist.tracks = playlist.tracks.filter(fn => fn !== fileName);
    await updatePlaylist(currentPlaylistId, { tracks: playlist.tracks });
    loadCurrentPlaylist();
}

function updatePlaylistDisplay() {
    const query = searchInput.value.toLowerCase();
    playlistItems.forEach(li => {
        const text = li.textContent.toLowerCase();
        li.style.display = text.includes(query) ? 'block' : 'none';
    });
}

function playTrack(index) {
    const track = currentTracks[index];
    if (!track) return;

    currentTrackIndex = index;
    if (track.type === 'static') {
        audio.src = encodeURI(track.path);
    } else {
        audio.src = URL.createObjectURL(track.blob);
    }
    audio.load();
    audio.play().catch(error => console.log('Autoplay prevented:', error));

    playlistItems.forEach(item => {
        item.classList.toggle('active', parseInt(item.dataset.index) === index);
    });

    currentTrackDisplay.textContent = `Now Playing: ${track.fileName}`;
}

function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
}

prevBtn.addEventListener('click', () => {
    currentTrackIndex = (currentTrackIndex - 1 + currentTracks.length) % currentTracks.length;
    playTrack(currentTrackIndex);
});

nextBtn.addEventListener('click', () => {
    currentTrackIndex = (currentTrackIndex + 1) % currentTracks.length;
    playTrack(currentTrackIndex);
});

shuffleBtn.addEventListener('click', () => {
    shuffleMode = !shuffleMode;
    shuffleBtn.classList.toggle('active', shuffleMode);
    if (shuffleMode) {
        shuffleArray(currentTracks);
        loadCurrentPlaylist();
    }
});

repeatBtn.addEventListener('click', () => {
    repeatMode = !repeatMode;
    repeatBtn.classList.toggle('active', repeatMode);
    audio.loop = repeatMode;
});

audio.addEventListener('ended', () => {
    if (!repeatMode) nextBtn.click();
});

searchInput.addEventListener('input', updatePlaylistDisplay);

uploadBtn.addEventListener('click', async () => {
    const files = fileUpload.files;
    for (const file of files) {
        try {
            const blob = new Blob([file], { type: file.type });
            await storeTrack(file.name, blob);
        } catch (error) {
            alert('Upload failed: ' + error.message);
            return;
        }
    }
    fileUpload.value = '';
    await loadAllTracks();
    loadAllTracksList();
    loadCurrentPlaylist();
});

addUrlBtn.addEventListener('click', async () => {
    const url = urlInput.value.trim();
    if (!url) return;
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error('Failed to fetch');
        const blob = await response.blob();
        const fileName = getFileName(url);
        await storeTrack(fileName, blob);
        urlInput.value = '';
        await loadAllTracks();
        loadAllTracksList();
        loadCurrentPlaylist();
    } catch (error) {
        alert('Failed to add audio from URL: ' + error.message);
    }
});

playlistSelect.addEventListener('change', async () => {
    currentPlaylistId = playlistSelect.value === 'all' ? null : parseInt(playlistSelect.value);
    renamePlaylistBtn.disabled = currentPlaylistId === null;
    await loadCurrentPlaylist();
    loadAllTracksList();
});

createPlaylistBtn.addEventListener('click', async () => {
    const name = prompt('Enter new playlist name:');
    if (name) {
        const id = await addPlaylist(name);
        await loadPlaylistsSelect();
        playlistSelect.value = id;
        currentPlaylistId = id;
        renamePlaylistBtn.disabled = false;
        await loadCurrentPlaylist();
        loadAllTracksList();
    }
});

renamePlaylistBtn.addEventListener('click', async () => {
    if (currentPlaylistId === null) return;
    const playlist = await getPlaylistById(currentPlaylistId);
    const newName = prompt('Enter new name:', playlist.name);
    if (newName) {
        await updatePlaylist(currentPlaylistId, { name: newName });
        await loadPlaylistsSelect();
        await loadCurrentPlaylist();
    }
});

async function removeTrack(fileName, li) {
    try {
        await deleteTrack(fileName);
        const playlists = await getAllPlaylists();
        for (const pl of playlists) {
            if (pl.tracks.includes(fileName)) {
                pl.tracks = pl.tracks.filter(fn => fn !== fileName);
                await updatePlaylist(pl.id, { tracks: pl.tracks });
            }
        }
        await loadAllTracks();
        loadAllTracksList();
        loadCurrentPlaylist();
    } catch (error) {
        alert('Remove failed: ' + error.message);
    }
}

window.addEventListener('load', async () => {
    try {
        db = await openDB();
        await loadAllTracks();
        await loadPlaylistsSelect();
        loadAllTracksList();
        await loadCurrentPlaylist();
    } catch (error) {
        alert('Error initializing: ' + error.message);
        allTracks = [...staticTracks.map((path, index) => ({ type: 'static', index, path, fileName: getFileName(path) }))];
        loadCurrentPlaylist();
    }
});