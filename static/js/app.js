/**
 * ============================================================================
 * LiveKit Real Avatar Application - Frontend JavaScript
 * ============================================================================
 *
 * WHAT THIS FILE DOES:
 * -------------------
 * This is the main JavaScript file that handles all real-time video
 * communication functionality for the LiveKit Real Avatar application.
 * It manages:
 * - Connecting to LiveKit rooms
 * - Publishing local video and audio
 * - Receiving and displaying remote participants
 * - Controlling video/audio/screen sharing
 * - Managing the user interface
 *
 * HOW IT WORKS (HIGH LEVEL):
 * --------------------------
 * 1. User enters room name and their name
 * 2. App requests a token from Python backend (/api/token)
 * 3. App uses token to connect to LiveKit server via WebRTC
 * 4. App captures user's camera and microphone
 * 5. App publishes these streams to the room
 * 6. App receives streams from other participants
 * 7. App displays all participants in a grid
 * 8. User can toggle video/audio or share screen
 *
 * KEY CONCEPTS:
 * -------------
 * - Room: A virtual space where participants can meet
 * - Track: A video or audio stream (e.g., camera, microphone, screen)
 * - Participant: A user in the room (can be local user or remote user)
 * - Publish: Sending your video/audio to others
 * - Subscribe: Receiving video/audio from others
 *
 * DEPENDENCIES:
 * ------------
 * - LiveKit Client SDK (loaded from CDN in index.html)
 *   Provides all WebRTC functionality and room management
 */

// ============================================================================
// MAIN APPLICATION CLASS
// ============================================================================

/**
 * LiveKitAvatarApp
 *
 * Main application class that manages the entire video communication system.
 * This class follows a single-responsibility pattern where each method
 * handles one specific task.
 *
 * STATE MANAGEMENT:
 * - room: The LiveKit room instance (null when not connected)
 * - localVideoTrack: User's camera stream
 * - localAudioTrack: User's microphone stream
 * - participants: Map of participant IDs to their DOM containers
 * - isVideoEnabled/isAudioEnabled: Track if media is currently enabled
 */
class LiveKitAvatarApp {
    /**
     * Constructor - Initialize the application
     *
     * This runs when: new LiveKitAvatarApp() is called
     * It sets up the initial state and prepares the UI
     */
    constructor() {
        // === STATE VARIABLES ===

        // LiveKit room instance - null until we connect
        this.room = null;

        // Local media tracks
        // These represent the user's camera and microphone
        this.localVideoTrack = null;  // User's camera
        this.localAudioTrack = null;  // User's microphone

        // Track state of video and audio
        // Used to toggle between on/off states
        this.isVideoEnabled = true;   // Start with video on
        this.isAudioEnabled = true;   // Start with audio on

        // Map to store participant data
        // Key: participant.sid (unique ID), Value: DOM container element
        // This lets us quickly find a participant's UI element
        this.participants = new Map();

        // === INITIALIZATION ===

        // Get references to all UI elements
        this.initializeUI();

        // Attach event handlers to buttons
        this.attachEventListeners();
    }

    /**
     * Initialize UI Elements
     *
     * WHAT: Gets references to all HTML elements we'll interact with
     * WHY: Faster than calling document.getElementById() repeatedly
     * HOW: Stores all elements in this.elements object for easy access
     *
     * Performance tip: We do this once at startup instead of searching
     * the DOM every time we need to interact with an element.
     */
    initializeUI() {
        this.elements = {
            // === PANELS ===
            connectionPanel: document.getElementById('connectionPanel'),  // Form to connect
            roomControls: document.getElementById('roomControls'),       // Control buttons
            avatarGrid: document.getElementById('avatarGrid'),           // Video grid
            connectionStatus: document.getElementById('connectionStatus'), // Status indicator
            errorMessage: document.getElementById('errorMessage'),       // Error display

            // === FORM INPUTS ===
            roomName: document.getElementById('roomName'),   // Room name input
            userName: document.getElementById('userName'),   // User name input

            // === BUTTONS ===
            connectBtn: document.getElementById('connectBtn'),           // Connect button
            disconnectBtn: document.getElementById('disconnectBtn'),     // Disconnect button
            toggleVideo: document.getElementById('toggleVideo'),         // Video on/off
            toggleAudio: document.getElementById('toggleAudio'),         // Audio on/off
            shareScreen: document.getElementById('shareScreen'),         // Screen share

            // === STATUS DISPLAYS ===
            roomNameDisplay: document.getElementById('roomNameDisplay'),     // Current room name
            participantCount: document.getElementById('participantCount')    // Number of participants
        };
    }

    /**
     * Attach Event Listeners
     *
     * WHAT: Connect button clicks to their handler functions
     * WHY: Makes buttons interactive
     * HOW: Uses addEventListener to register click handlers
     *
     * Note: We use arrow functions () => to preserve 'this' context
     */
    attachEventListeners() {
        // Connect button - Join a room
        this.elements.connectBtn.addEventListener('click', () => this.connect());

        // Disconnect button - Leave the room
        this.elements.disconnectBtn.addEventListener('click', () => this.disconnect());

        // Toggle video button - Turn camera on/off
        this.elements.toggleVideo.addEventListener('click', () => this.toggleVideo());

        // Toggle audio button - Mute/unmute microphone
        this.elements.toggleAudio.addEventListener('click', () => this.toggleAudio());

        // Share screen button - Start/stop screen sharing
        this.elements.shareScreen.addEventListener('click', () => this.toggleScreenShare());
    }

    /**
     * Connect to LiveKit Room
     *
     * THIS IS THE MAIN CONNECTION FLOW - MOST IMPORTANT METHOD
     * =========================================================
     *
     * WHAT: Connects user to a video room
     *
     * HOW IT WORKS (Step by Step):
     * 1. Validate user inputs (room name, user name)
     * 2. Call Python backend to get a secure token
     * 3. Create a LiveKit Room instance
     * 4. Set up event listeners for room events
     * 5. Connect to LiveKit server with the token
     * 6. Enable user's camera and microphone
     * 7. Update UI to show connected state
     *
     * SECURITY NOTE:
     * We never store API keys in frontend code. Instead, we request
     * a token from our Python backend which generates it securely.
     */
    async connect() {
        try {
            // === STEP 1: PREPARE UI ===

            // Clear any previous error messages
            this.showError('');

            // Disable connect button and show "Connecting..." state
            this.elements.connectBtn.disabled = true;
            this.elements.connectBtn.textContent = 'Connecting...';

            // === STEP 2: GET USER INPUT ===

            // Get values from input fields and remove extra whitespace
            const roomName = this.elements.roomName.value.trim();
            const userName = this.elements.userName.value.trim();

            // Validate that both fields are filled in
            if (!roomName || !userName) {
                throw new Error('Please fill in all required fields');
            }

            // === STEP 3: REQUEST TOKEN FROM BACKEND ===

            // Call our Python backend to generate a secure JWT token
            // This is a POST request to /api/token endpoint
            const response = await fetch('/api/token', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',  // We're sending JSON
                },
                body: JSON.stringify({
                    room_name: roomName,          // Which room to join
                    participant_name: userName     // Display name for user
                })
            });

            // Check if request failed
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Failed to generate token');
            }

            // Extract token and server URL from response
            const { token, url } = await response.json();

            // === STEP 4: CREATE LIVEKIT ROOM ===

            // Create a new LiveKit room instance with configuration
            this.room = new LivekitClient.Room({
                // Adaptive stream: Automatically adjust quality based on bandwidth
                adaptiveStream: true,

                // Dynacast: Dynamically broadcast only to active viewers
                dynacast: true,

                // Default video settings
                videoCaptureDefaults: {
                    resolution: LivekitClient.VideoPresets.h720.resolution,  // 720p
                }
            });

            // === STEP 5: SET UP EVENT HANDLERS ===

            // Register listeners for room events (someone joins, track added, etc.)
            this.setupRoomEvents();

            // === STEP 6: CONNECT TO LIVEKIT SERVER ===

            // Connect to the LiveKit server using WebSocket
            await this.room.connect(url, token, {
                autoSubscribe: true,  // Automatically receive others' video/audio
            });

            // === STEP 7: ENABLE LOCAL VIDEO AND AUDIO ===

            // Request permission for camera/mic and publish to room
            await this.enableLocalTracks();

            // === STEP 8: UPDATE UI ===

            // Update connection status indicator (red -> green)
            this.updateConnectionStatus(true);

            // Hide connection form, show control buttons
            this.elements.connectionPanel.classList.add('hidden');
            this.elements.roomControls.classList.remove('hidden');

            // Display the room name
            this.elements.roomNameDisplay.textContent = `Room: ${roomName}`;

            // Log success for debugging
            console.log('Connected to room:', roomName);

        } catch (error) {
            // === ERROR HANDLING ===

            // Log error details for debugging
            console.error('Connection error:', error);

            // Show user-friendly error message
            this.showError(`Failed to connect: ${error.message}`);

            // Reset button to allow retry
            this.elements.connectBtn.disabled = false;
            this.elements.connectBtn.textContent = 'Connect to Room';
        }
    }

    /**
     * Setup Room Event Handlers
     *
     * WHAT: Register listeners for room events
     * WHY: We need to know when things happen (someone joins, new video, etc.)
     * HOW: Use LiveKit's event system with .on() method
     *
     * KEY EVENTS:
     * - TrackSubscribed: We received a new video/audio stream
     * - TrackUnsubscribed: Someone stopped sharing video/audio
     * - ParticipantConnected: Someone joined the room
     * - ParticipantDisconnected: Someone left the room
     * - Disconnected: We lost connection to the room
     *
     * Think of this like setting up notifications - we're telling the system
     * "when X happens, call this function"
     */
    setupRoomEvents() {
        this.room
            // === TRACK SUBSCRIBED ===
            // Triggered when: We receive a new video or audio stream from someone
            // What we do: Attach it to a video element so we can see/hear it
            .on(LivekitClient.RoomEvent.TrackSubscribed, (track, publication, participant) => {
                console.log('Track subscribed:', track.kind, participant.identity);
                this.handleTrackSubscribed(track, publication, participant);
            })

            // === TRACK UNSUBSCRIBED ===
            // Triggered when: Someone stops sharing their video or audio
            // What we do: Remove the track and update their status
            .on(LivekitClient.RoomEvent.TrackUnsubscribed, (track, publication, participant) => {
                console.log('Track unsubscribed:', track.kind, participant.identity);
                this.handleTrackUnsubscribed(track, participant);
            })

            // === PARTICIPANT CONNECTED ===
            // Triggered when: A new person joins the room
            // What we do: Create a container for their video
            .on(LivekitClient.RoomEvent.ParticipantConnected, (participant) => {
                console.log('Participant connected:', participant.identity);
                this.addParticipant(participant);
            })

            // === PARTICIPANT DISCONNECTED ===
            // Triggered when: Someone leaves the room
            // What we do: Remove their video container
            .on(LivekitClient.RoomEvent.ParticipantDisconnected, (participant) => {
                console.log('Participant disconnected:', participant.identity);
                this.removeParticipant(participant);
            })

            // === LOCAL TRACK PUBLISHED ===
            // Triggered when: Our video/audio is successfully published
            // What we do: Just log it (could add UI feedback here)
            .on(LivekitClient.RoomEvent.LocalTrackPublished, (publication, participant) => {
                console.log('Local track published:', publication.kind);
            })

            // === DISCONNECTED ===
            // Triggered when: We lose connection to the room
            // What we do: Clean up and reset UI
            .on(LivekitClient.RoomEvent.Disconnected, () => {
                console.log('Disconnected from room');
                this.handleDisconnect();
            })

            // === AUDIO PLAYBACK STATUS CHANGED ===
            // Triggered when: Browser audio playback policy changes
            // What we do: Log it (some browsers block audio until user interaction)
            .on(LivekitClient.RoomEvent.AudioPlaybackStatusChanged, () => {
                console.log('Audio playback status changed');
            });
    }

    /**
     * Enable Local Video and Audio Tracks
     *
     * WHAT: Request access to camera/mic and publish to room
     * WHY: So others can see and hear us
     * HOW: Use LiveKit SDK to create and publish tracks
     *
     * SECURITY NOTE:
     * Browser will show a permission popup asking user to allow camera/mic access.
     * If user denies, this will throw an error.
     *
     * FLOW:
     * 1. Request camera access and create video track
     * 2. Publish video track to room
     * 3. Request microphone access and create audio track
     * 4. Publish audio track to room
     * 5. Add our video to the UI
     */
    async enableLocalTracks() {
        try {
            // === CREATE AND PUBLISH VIDEO TRACK ===

            // Request camera access and create video track
            // This will trigger browser permission popup if not already granted
            this.localVideoTrack = await LivekitClient.createLocalVideoTrack({
                resolution: LivekitClient.VideoPresets.h720.resolution,  // 1280x720
            });

            // Publish video track to room so others can see it
            await this.room.localParticipant.publishTrack(this.localVideoTrack);

            // === CREATE AND PUBLISH AUDIO TRACK ===

            // Request microphone access and create audio track
            this.localAudioTrack = await LivekitClient.createLocalAudioTrack();

            // Publish audio track to room so others can hear it
            await this.room.localParticipant.publishTrack(this.localAudioTrack);

            // === ADD LOCAL VIDEO TO UI ===

            // Create a video container for our own video and add it to grid
            this.addLocalParticipant();

        } catch (error) {
            // If user denies camera/mic permission or hardware error
            console.error('Error enabling local tracks:', error);
            throw error;  // Re-throw so connect() can handle it
        }
    }

    /**
     * Add Local Participant to Grid
     *
     * WHAT: Add our own video to the avatar grid
     * WHY: So we can see ourselves (like a mirror)
     * HOW: Create container, attach video track, add to grid
     *
     * Note: We mute our own audio so we don't hear ourselves
     */
    addLocalParticipant() {
        // Get our participant object
        const participant = this.room.localParticipant;

        // Create a container for our video (isLocal=true adds "You" badge)
        const container = this.createAvatarContainer(participant, true);

        // Attach our video track to the video element
        if (this.localVideoTrack) {
            const videoElement = container.querySelector('.avatar-video');
            this.localVideoTrack.attach(videoElement);  // Connect track to video element
        }

        // Add container to the grid
        this.elements.avatarGrid.appendChild(container);

        // Store in participants map for later reference
        this.participants.set(participant.sid, container);

        // Update the participant count display
        this.updateParticipantCount();
    }

    /**
     * Add Remote Participant to Grid
     *
     * WHAT: Add another user's video container to grid
     * WHY: To prepare for displaying their video once we receive it
     * HOW: Create empty container and add to grid
     *
     * Note: Video will be attached later when TrackSubscribed event fires
     */
    addParticipant(participant) {
        // Check if we already have this participant
        if (this.participants.has(participant.sid)) {
            return;  // Already added, do nothing
        }

        // Create container for this remote participant
        const container = this.createAvatarContainer(participant, false);

        // Add to grid
        this.elements.avatarGrid.appendChild(container);

        // Store in participants map
        this.participants.set(participant.sid, container);

        // Update count
        this.updateParticipantCount();
    }

    /**
     * Remove Participant from Grid
     *
     * WHAT: Remove a participant's video when they leave
     * WHY: Clean up the UI
     * HOW: Find their container and remove from DOM
     */
    removeParticipant(participant) {
        // Find this participant's container
        const container = this.participants.get(participant.sid);

        if (container) {
            // Remove from DOM (this also removes video element)
            container.remove();

            // Remove from our map
            this.participants.delete(participant.sid);

            // Update count
            this.updateParticipantCount();
        }
    }

    /**
     * Create Avatar Container
     *
     * WHAT: Create HTML structure for displaying a participant's video
     * WHY: Consistent UI for all participants
     * HOW: Build DOM elements programmatically
     *
     * STRUCTURE:
     * <div class="avatar-container">
     *   <video class="avatar-video"></video>      <!-- Video display -->
     *   <div class="avatar-info">                 <!-- Overlay info -->
     *     <div class="avatar-name">Name</div>     <!-- Participant name -->
     *     <div class="avatar-status">             <!-- Video/audio status -->
     *       Status badges
     *     </div>
     *   </div>
     *   <div class="local-badge">You</div>        <!-- Only for local user -->
     * </div>
     *
     * @param {Participant} participant - LiveKit participant object
     * @param {boolean} isLocal - True if this is the local user
     * @returns {HTMLElement} Container element ready to be added to DOM
     */
    createAvatarContainer(participant, isLocal = false) {
        // === CREATE CONTAINER ===
        const container = document.createElement('div');
        container.className = 'avatar-container';
        container.id = `participant-${participant.sid}`;  // Unique ID

        // === CREATE VIDEO ELEMENT ===
        const video = document.createElement('video');
        video.className = 'avatar-video';
        video.autoplay = true;      // Start playing as soon as track is attached
        video.playsInline = true;   // iOS compatibility

        // Mute local video so we don't hear ourselves
        if (isLocal) {
            video.muted = true;
        }

        // === CREATE INFO OVERLAY ===
        const info = document.createElement('div');
        info.className = 'avatar-info';

        // Name display
        const name = document.createElement('div');
        name.className = 'avatar-name';
        name.textContent = participant.identity || 'Anonymous';

        // Status display (video on/off, audio on/off)
        const status = document.createElement('div');
        status.className = 'avatar-status';

        // Add name and status to info overlay
        info.appendChild(name);
        info.appendChild(status);

        // === ADD LOCAL BADGE ===
        // Only for local user, adds "You" badge in corner
        if (isLocal) {
            const badge = document.createElement('div');
            badge.className = 'local-badge';
            badge.textContent = 'You';
            container.appendChild(badge);
        }

        // === ASSEMBLE CONTAINER ===
        container.appendChild(video);
        container.appendChild(info);

        return container;
    }

    /**
     * Handle Track Subscribed
     *
     * WHAT: Process a new video or audio track from a participant
     * WHY: To display their video or play their audio
     * HOW: Attach track to appropriate HTML element
     *
     * FLOW:
     * 1. Find (or create) participant's container
     * 2. If video track: attach to <video> element
     * 3. If audio track: create <audio> element and attach
     * 4. Update status badges
     */
    handleTrackSubscribed(track, publication, participant) {
        // Find participant's container
        let container = this.participants.get(participant.sid);

        // If container doesn't exist yet, create it
        if (!container) {
            this.addParticipant(participant);
            // Recursive call now that participant exists
            return this.handleTrackSubscribed(track, publication, participant);
        }

        // === HANDLE VIDEO TRACK ===
        if (track.kind === LivekitClient.Track.Kind.Video) {
            // Find the video element in the container
            const videoElement = container.querySelector('.avatar-video');

            // Attach track to video element (this makes video display)
            track.attach(videoElement);
        }
        // === HANDLE AUDIO TRACK ===
        else if (track.kind === LivekitClient.Track.Kind.Audio) {
            // Audio tracks create their own <audio> element
            const audioElement = track.attach();

            // Add audio element to container (hidden, but plays sound)
            container.appendChild(audioElement);
        }

        // Update status badges (video on/off, audio on/off)
        this.updateParticipantStatus(participant, container);
    }

    /**
     * Handle Track Unsubscribed
     *
     * WHAT: Clean up when a participant stops sharing video/audio
     * WHY: To remove the track and update UI
     * HOW: Detach track and update status
     */
    handleTrackUnsubscribed(track, participant) {
        // Detach track from its HTML element
        track.detach();

        // Find participant's container
        const container = this.participants.get(participant.sid);

        // Update their status badges
        if (container) {
            this.updateParticipantStatus(participant, container);
        }
    }

    /**
     * Update Participant Status Badges
     *
     * WHAT: Update the video/audio status indicators for a participant
     * WHY: Show visual feedback of their video/audio state
     * HOW: Check their track publications and generate status HTML
     *
     * STATUS BADGES:
     * - 📹 Video On / 🚫 Video Off
     * - 🎤 Audio On / 🔇 Muted
     */
    updateParticipantStatus(participant, container) {
        // Find status element in container
        const status = container.querySelector('.avatar-status');
        if (!status) return;

        // === CHECK VIDEO STATUS ===
        // Look through all video tracks to see if any are active
        const videoEnabled = Array.from(participant.videoTrackPublications.values())
            .some(pub => pub.isSubscribed && !pub.isMuted);

        // === CHECK AUDIO STATUS ===
        // Look through all audio tracks to see if any are active
        const audioEnabled = Array.from(participant.audioTrackPublications.values())
            .some(pub => pub.isSubscribed && !pub.isMuted);

        // === UPDATE STATUS HTML ===
        status.innerHTML = `
            <span class="status-badge">
                ${videoEnabled ? '📹' : '🚫'} ${videoEnabled ? 'Video On' : 'Video Off'}
            </span>
            <span class="status-badge">
                ${audioEnabled ? '🎤' : '🔇'} ${audioEnabled ? 'Audio On' : 'Muted'}
            </span>
        `;
    }

    /**
     * Toggle Video On/Off
     *
     * WHAT: Turn camera on or off
     * WHY: Privacy - user may not want to be on camera
     * HOW: Call setEnabled() on video track
     *
     * Note: This doesn't stop the camera completely, just stops sending video.
     * To fully stop camera, you would unpublish the track.
     */
    async toggleVideo() {
        // Safety check: make sure we're connected and have a video track
        if (!this.room || !this.localVideoTrack) return;

        // Toggle state
        this.isVideoEnabled = !this.isVideoEnabled;

        // Apply to track
        await this.localVideoTrack.setEnabled(this.isVideoEnabled);

        // Update button appearance
        this.elements.toggleVideo.classList.toggle('active', this.isVideoEnabled);

        // Log for debugging
        console.log('Video:', this.isVideoEnabled ? 'enabled' : 'disabled');
    }

    /**
     * Toggle Audio On/Off
     *
     * WHAT: Mute or unmute microphone
     * WHY: Privacy and noise control
     * HOW: Call setEnabled() on audio track
     */
    async toggleAudio() {
        // Safety check
        if (!this.room || !this.localAudioTrack) return;

        // Toggle state
        this.isAudioEnabled = !this.isAudioEnabled;

        // Apply to track
        await this.localAudioTrack.setEnabled(this.isAudioEnabled);

        // Update button appearance
        this.elements.toggleAudio.classList.toggle('active', this.isAudioEnabled);

        // Log for debugging
        console.log('Audio:', this.isAudioEnabled ? 'enabled' : 'disabled');
    }

    /**
     * Toggle Screen Share
     *
     * WHAT: Start or stop sharing your screen
     * WHY: For presentations, demos, collaboration
     * HOW: Use LiveKit's screen share API
     *
     * FLOW:
     * - If already sharing: stop sharing
     * - If not sharing: request screen share and publish track
     */
    async toggleScreenShare() {
        // Safety check
        if (!this.room) return;

        try {
            // Get all our published video tracks
            const tracks = Array.from(this.room.localParticipant.videoTrackPublications.values());

            // Look for existing screen share track
            const screenTrack = tracks.find(track => track.source === LivekitClient.Track.Source.ScreenShare);

            if (screenTrack) {
                // === STOP SCREEN SHARING ===

                // Unpublish the screen share track
                await this.room.localParticipant.unpublishTrack(screenTrack.track);

                // Update button appearance
                this.elements.shareScreen.classList.remove('active');

                console.log('Screen sharing stopped');
            } else {
                // === START SCREEN SHARING ===

                // Request screen share (browser will show picker)
                await this.room.localParticipant.setScreenShareEnabled(true);

                // Update button appearance
                this.elements.shareScreen.classList.add('active');

                console.log('Screen sharing started');
            }
        } catch (error) {
            // User probably cancelled the screen share dialog
            console.error('Screen share error:', error);
            this.showError(`Screen share failed: ${error.message}`);
        }
    }

    /**
     * Disconnect from Room
     *
     * WHAT: Leave the video room
     * WHY: User wants to exit
     * HOW: Call room.disconnect() and clean up
     */
    async disconnect() {
        if (this.room) {
            // Tell LiveKit server we're leaving
            this.room.disconnect();

            // Clean up UI and state
            this.handleDisconnect();
        }
    }

    /**
     * Handle Disconnect Cleanup
     *
     * WHAT: Clean up after disconnecting from room
     * WHY: Stop camera/mic and reset UI
     * HOW: Stop tracks, clear UI, reset state
     *
     * This is called both when:
     * - User clicks disconnect button
     * - Connection is lost unexpectedly
     */
    handleDisconnect() {
        // === CLEAN UP MEDIA TRACKS ===

        // Stop video track and release camera
        if (this.localVideoTrack) {
            this.localVideoTrack.stop();  // Stops camera
            this.localVideoTrack = null;
        }

        // Stop audio track and release microphone
        if (this.localAudioTrack) {
            this.localAudioTrack.stop();  // Stops mic
            this.localAudioTrack = null;
        }

        // === CLEAR UI ===

        // Remove all participant video containers
        this.elements.avatarGrid.innerHTML = '';

        // Clear participants map
        this.participants.clear();

        // === UPDATE CONNECTION STATUS ===

        // Change status indicator to disconnected (green -> red)
        this.updateConnectionStatus(false);

        // Show connection form, hide controls
        this.elements.roomControls.classList.add('hidden');
        this.elements.connectionPanel.classList.remove('hidden');

        // Re-enable connect button
        this.elements.connectBtn.disabled = false;
        this.elements.connectBtn.textContent = 'Connect to Room';

        // === RESET BUTTON STATES ===

        // Remove active state from all control buttons
        this.elements.toggleVideo.classList.remove('active');
        this.elements.toggleAudio.classList.remove('active');
        this.elements.shareScreen.classList.remove('active');

        // === RESET STATE ===

        // Clear room reference
        this.room = null;

        // Reset media states to enabled
        this.isVideoEnabled = true;
        this.isAudioEnabled = true;
    }

    /**
     * Update Connection Status Indicator
     *
     * WHAT: Update the status indicator (red/green dot)
     * WHY: Visual feedback of connection state
     * HOW: Add/remove CSS class
     */
    updateConnectionStatus(connected) {
        // Find status elements
        const indicator = this.elements.connectionStatus.querySelector('.status-indicator');
        const text = this.elements.connectionStatus.querySelector('.status-text');

        if (connected) {
            // Connected state: green dot
            indicator.classList.add('connected');
            text.textContent = 'Connected';
        } else {
            // Disconnected state: red dot
            indicator.classList.remove('connected');
            text.textContent = 'Disconnected';
        }
    }

    /**
     * Update Participant Count Display
     *
     * WHAT: Update the "X participants" text
     * WHY: Show how many people are in the room
     * HOW: Count participants map and update text
     */
    updateParticipantCount() {
        const count = this.participants.size;

        // Use proper grammar (1 participant vs 2 participants)
        this.elements.participantCount.textContent =
            `${count} participant${count !== 1 ? 's' : ''}`;
    }

    /**
     * Show Error Message
     *
     * WHAT: Display or hide error message
     * WHY: User feedback for errors
     * HOW: Set text and toggle visibility
     *
     * @param {string} message - Error message to show (empty string to hide)
     */
    showError(message) {
        if (message) {
            // Show error message
            this.elements.errorMessage.textContent = message;
            this.elements.errorMessage.classList.remove('hidden');
        } else {
            // Hide error message
            this.elements.errorMessage.classList.add('hidden');
        }
    }
}

// ============================================================================
// APPLICATION INITIALIZATION
// ============================================================================

/**
 * Initialize the application when page loads
 *
 * WHAT: Create app instance when DOM is ready
 * WHY: Can't interact with DOM elements before they exist
 * HOW: Wait for DOMContentLoaded event
 *
 * DOMContentLoaded fires when: HTML is fully loaded and parsed
 * This is earlier than 'load' event (which waits for images, etc.)
 */
document.addEventListener('DOMContentLoaded', () => {
    console.log('LiveKit Real Avatar App initializing...');

    // Create application instance (constructor runs initialization)
    const app = new LiveKitAvatarApp();

    console.log('App initialized and ready');

    // === SET INITIAL BUTTON STATES ===
    // Mark video and audio buttons as active (on by default)
    document.getElementById('toggleVideo').classList.add('active');
    document.getElementById('toggleAudio').classList.add('active');
});
