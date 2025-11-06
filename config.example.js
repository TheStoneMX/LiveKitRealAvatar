// Example configuration for LiveKit Real Avatar
// Copy this file and customize for your setup

const config = {
    // LiveKit server URL - replace with your LiveKit server
    // For LiveKit Cloud: wss://your-project.livekit.cloud
    // For local development: ws://localhost:7880
    serverUrl: 'ws://localhost:7880',

    // Access token (optional for development)
    // For production, generate tokens server-side
    // See: https://docs.livekit.io/guides/access-tokens/
    token: '',

    // Default room settings
    room: {
        name: 'test-room',
        adaptiveStream: true,
        dynacast: true,
        videoCaptureDefaults: {
            resolution: {
                width: 1280,
                height: 720,
                frameRate: 30
            }
        }
    },

    // User settings
    user: {
        name: 'User',
        autoJoin: false
    }
};

// Export for use in application
if (typeof module !== 'undefined' && module.exports) {
    module.exports = config;
}
