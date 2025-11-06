// LiveKit Real Avatar Application
class LiveKitAvatarApp {
    constructor() {
        this.room = null;
        this.localVideoTrack = null;
        this.localAudioTrack = null;
        this.isVideoEnabled = true;
        this.isAudioEnabled = true;
        this.participants = new Map();

        this.initializeUI();
        this.attachEventListeners();
    }

    initializeUI() {
        this.elements = {
            connectionPanel: document.getElementById('connectionPanel'),
            roomControls: document.getElementById('roomControls'),
            avatarGrid: document.getElementById('avatarGrid'),
            connectionStatus: document.getElementById('connectionStatus'),
            errorMessage: document.getElementById('errorMessage'),

            roomName: document.getElementById('roomName'),
            userName: document.getElementById('userName'),

            connectBtn: document.getElementById('connectBtn'),
            disconnectBtn: document.getElementById('disconnectBtn'),
            toggleVideo: document.getElementById('toggleVideo'),
            toggleAudio: document.getElementById('toggleAudio'),
            shareScreen: document.getElementById('shareScreen'),

            roomNameDisplay: document.getElementById('roomNameDisplay'),
            participantCount: document.getElementById('participantCount')
        };
    }

    attachEventListeners() {
        this.elements.connectBtn.addEventListener('click', () => this.connect());
        this.elements.disconnectBtn.addEventListener('click', () => this.disconnect());
        this.elements.toggleVideo.addEventListener('click', () => this.toggleVideo());
        this.elements.toggleAudio.addEventListener('click', () => this.toggleAudio());
        this.elements.shareScreen.addEventListener('click', () => this.toggleScreenShare());
    }

    async connect() {
        try {
            this.showError('');
            this.elements.connectBtn.disabled = true;
            this.elements.connectBtn.textContent = 'Connecting...';

            const roomName = this.elements.roomName.value.trim();
            const userName = this.elements.userName.value.trim();

            if (!roomName || !userName) {
                throw new Error('Please fill in all required fields');
            }

            // Request token from Python backend
            const response = await fetch('/api/token', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    room_name: roomName,
                    participant_name: userName
                })
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Failed to generate token');
            }

            const { token, url } = await response.json();

            // Create room instance
            this.room = new LivekitClient.Room({
                adaptiveStream: true,
                dynacast: true,
                videoCaptureDefaults: {
                    resolution: LivekitClient.VideoPresets.h720.resolution,
                }
            });

            // Set up room event handlers
            this.setupRoomEvents();

            // Connect to room
            await this.room.connect(url, token, {
                autoSubscribe: true,
            });

            // Enable local video and audio
            await this.enableLocalTracks();

            // Update UI
            this.updateConnectionStatus(true);
            this.elements.connectionPanel.classList.add('hidden');
            this.elements.roomControls.classList.remove('hidden');
            this.elements.roomNameDisplay.textContent = `Room: ${roomName}`;

            console.log('Connected to room:', roomName);

        } catch (error) {
            console.error('Connection error:', error);
            this.showError(`Failed to connect: ${error.message}`);
            this.elements.connectBtn.disabled = false;
            this.elements.connectBtn.textContent = 'Connect to Room';
        }
    }

    setupRoomEvents() {
        this.room
            .on(LivekitClient.RoomEvent.TrackSubscribed, (track, publication, participant) => {
                console.log('Track subscribed:', track.kind, participant.identity);
                this.handleTrackSubscribed(track, publication, participant);
            })
            .on(LivekitClient.RoomEvent.TrackUnsubscribed, (track, publication, participant) => {
                console.log('Track unsubscribed:', track.kind, participant.identity);
                this.handleTrackUnsubscribed(track, participant);
            })
            .on(LivekitClient.RoomEvent.ParticipantConnected, (participant) => {
                console.log('Participant connected:', participant.identity);
                this.addParticipant(participant);
            })
            .on(LivekitClient.RoomEvent.ParticipantDisconnected, (participant) => {
                console.log('Participant disconnected:', participant.identity);
                this.removeParticipant(participant);
            })
            .on(LivekitClient.RoomEvent.LocalTrackPublished, (publication, participant) => {
                console.log('Local track published:', publication.kind);
            })
            .on(LivekitClient.RoomEvent.Disconnected, () => {
                console.log('Disconnected from room');
                this.handleDisconnect();
            })
            .on(LivekitClient.RoomEvent.AudioPlaybackStatusChanged, () => {
                console.log('Audio playback status changed');
            });
    }

    async enableLocalTracks() {
        try {
            // Create and publish video track
            this.localVideoTrack = await LivekitClient.createLocalVideoTrack({
                resolution: LivekitClient.VideoPresets.h720.resolution,
            });
            await this.room.localParticipant.publishTrack(this.localVideoTrack);

            // Create and publish audio track
            this.localAudioTrack = await LivekitClient.createLocalAudioTrack();
            await this.room.localParticipant.publishTrack(this.localAudioTrack);

            // Add local participant to grid
            this.addLocalParticipant();

        } catch (error) {
            console.error('Error enabling local tracks:', error);
            throw error;
        }
    }

    addLocalParticipant() {
        const participant = this.room.localParticipant;
        const container = this.createAvatarContainer(participant, true);

        if (this.localVideoTrack) {
            const videoElement = container.querySelector('.avatar-video');
            this.localVideoTrack.attach(videoElement);
        }

        this.elements.avatarGrid.appendChild(container);
        this.participants.set(participant.sid, container);
        this.updateParticipantCount();
    }

    addParticipant(participant) {
        if (this.participants.has(participant.sid)) {
            return;
        }

        const container = this.createAvatarContainer(participant, false);
        this.elements.avatarGrid.appendChild(container);
        this.participants.set(participant.sid, container);
        this.updateParticipantCount();
    }

    removeParticipant(participant) {
        const container = this.participants.get(participant.sid);
        if (container) {
            container.remove();
            this.participants.delete(participant.sid);
            this.updateParticipantCount();
        }
    }

    createAvatarContainer(participant, isLocal = false) {
        const container = document.createElement('div');
        container.className = 'avatar-container';
        container.id = `participant-${participant.sid}`;

        const video = document.createElement('video');
        video.className = 'avatar-video';
        video.autoplay = true;
        video.playsInline = true;
        if (isLocal) {
            video.muted = true;
        }

        const info = document.createElement('div');
        info.className = 'avatar-info';

        const name = document.createElement('div');
        name.className = 'avatar-name';
        name.textContent = participant.identity || 'Anonymous';

        const status = document.createElement('div');
        status.className = 'avatar-status';

        info.appendChild(name);
        info.appendChild(status);

        if (isLocal) {
            const badge = document.createElement('div');
            badge.className = 'local-badge';
            badge.textContent = 'You';
            container.appendChild(badge);
        }

        container.appendChild(video);
        container.appendChild(info);

        return container;
    }

    handleTrackSubscribed(track, publication, participant) {
        const container = this.participants.get(participant.sid);
        if (!container) {
            this.addParticipant(participant);
            return this.handleTrackSubscribed(track, publication, participant);
        }

        if (track.kind === LivekitClient.Track.Kind.Video) {
            const videoElement = container.querySelector('.avatar-video');
            track.attach(videoElement);
        } else if (track.kind === LivekitClient.Track.Kind.Audio) {
            const audioElement = track.attach();
            container.appendChild(audioElement);
        }

        this.updateParticipantStatus(participant, container);
    }

    handleTrackUnsubscribed(track, participant) {
        track.detach();
        const container = this.participants.get(participant.sid);
        if (container) {
            this.updateParticipantStatus(participant, container);
        }
    }

    updateParticipantStatus(participant, container) {
        const status = container.querySelector('.avatar-status');
        if (!status) return;

        const videoEnabled = Array.from(participant.videoTrackPublications.values())
            .some(pub => pub.isSubscribed && !pub.isMuted);
        const audioEnabled = Array.from(participant.audioTrackPublications.values())
            .some(pub => pub.isSubscribed && !pub.isMuted);

        status.innerHTML = `
            <span class="status-badge">
                ${videoEnabled ? '📹' : '🚫'} ${videoEnabled ? 'Video On' : 'Video Off'}
            </span>
            <span class="status-badge">
                ${audioEnabled ? '🎤' : '🔇'} ${audioEnabled ? 'Audio On' : 'Muted'}
            </span>
        `;
    }

    async toggleVideo() {
        if (!this.room || !this.localVideoTrack) return;

        this.isVideoEnabled = !this.isVideoEnabled;
        await this.localVideoTrack.setEnabled(this.isVideoEnabled);

        this.elements.toggleVideo.classList.toggle('active', this.isVideoEnabled);
        console.log('Video:', this.isVideoEnabled ? 'enabled' : 'disabled');
    }

    async toggleAudio() {
        if (!this.room || !this.localAudioTrack) return;

        this.isAudioEnabled = !this.isAudioEnabled;
        await this.localAudioTrack.setEnabled(this.isAudioEnabled);

        this.elements.toggleAudio.classList.toggle('active', this.isAudioEnabled);
        console.log('Audio:', this.isAudioEnabled ? 'enabled' : 'disabled');
    }

    async toggleScreenShare() {
        if (!this.room) return;

        try {
            const tracks = Array.from(this.room.localParticipant.videoTrackPublications.values());
            const screenTrack = tracks.find(track => track.source === LivekitClient.Track.Source.ScreenShare);

            if (screenTrack) {
                // Stop screen sharing
                await this.room.localParticipant.unpublishTrack(screenTrack.track);
                this.elements.shareScreen.classList.remove('active');
                console.log('Screen sharing stopped');
            } else {
                // Start screen sharing
                await this.room.localParticipant.setScreenShareEnabled(true);
                this.elements.shareScreen.classList.add('active');
                console.log('Screen sharing started');
            }
        } catch (error) {
            console.error('Screen share error:', error);
            this.showError(`Screen share failed: ${error.message}`);
        }
    }

    async disconnect() {
        if (this.room) {
            this.room.disconnect();
            this.handleDisconnect();
        }
    }

    handleDisconnect() {
        // Clean up tracks
        if (this.localVideoTrack) {
            this.localVideoTrack.stop();
            this.localVideoTrack = null;
        }
        if (this.localAudioTrack) {
            this.localAudioTrack.stop();
            this.localAudioTrack = null;
        }

        // Clear UI
        this.elements.avatarGrid.innerHTML = '';
        this.participants.clear();

        // Update status
        this.updateConnectionStatus(false);
        this.elements.roomControls.classList.add('hidden');
        this.elements.connectionPanel.classList.remove('hidden');
        this.elements.connectBtn.disabled = false;
        this.elements.connectBtn.textContent = 'Connect to Room';

        // Reset button states
        this.elements.toggleVideo.classList.remove('active');
        this.elements.toggleAudio.classList.remove('active');
        this.elements.shareScreen.classList.remove('active');

        this.room = null;
        this.isVideoEnabled = true;
        this.isAudioEnabled = true;
    }

    updateConnectionStatus(connected) {
        const indicator = this.elements.connectionStatus.querySelector('.status-indicator');
        const text = this.elements.connectionStatus.querySelector('.status-text');

        if (connected) {
            indicator.classList.add('connected');
            text.textContent = 'Connected';
        } else {
            indicator.classList.remove('connected');
            text.textContent = 'Disconnected';
        }
    }

    updateParticipantCount() {
        const count = this.participants.size;
        this.elements.participantCount.textContent = `${count} participant${count !== 1 ? 's' : ''}`;
    }

    showError(message) {
        if (message) {
            this.elements.errorMessage.textContent = message;
            this.elements.errorMessage.classList.remove('hidden');
        } else {
            this.elements.errorMessage.classList.add('hidden');
        }
    }
}

// Initialize the application when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    console.log('LiveKit Real Avatar App initializing...');
    const app = new LiveKitAvatarApp();
    console.log('App initialized and ready');

    // Mark video and audio as active by default
    document.getElementById('toggleVideo').classList.add('active');
    document.getElementById('toggleAudio').classList.add('active');
});
