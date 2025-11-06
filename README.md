# LiveKit Real Avatar

A real-time video communication application built with LiveKit that displays participants as interactive avatars with video feeds.

## Features

- Real-time video and audio communication
- Interactive avatar grid displaying all participants
- Live video/audio controls (mute/unmute, camera on/off)
- Screen sharing capability
- Responsive design for mobile and desktop
- Real-time participant status updates
- Beautiful gradient UI with smooth animations

## Prerequisites

- A LiveKit server (local or cloud)
- Modern web browser with WebRTC support
- Node.js and npm (for running development server)

## Quick Start

### 1. Clone and Install

```bash
git clone <repository-url>
cd LiveKitRealAvatar
npm install
```

### 2. Start Development Server

```bash
npm start
```

This will start a local HTTP server on `http://localhost:8080` and open the application in your browser.

### 3. Set Up LiveKit Server

#### Option A: Local Development

Install and run LiveKit server locally:

```bash
# Using Docker
docker run --rm -p 7880:7880 \
  -p 7881:7881 \
  -p 7882:7882/udp \
  -e LIVEKIT_KEYS="devkey: secret" \
  livekit/livekit-server \
  --dev
```

Then use these settings in the app:
- **Server URL**: `ws://localhost:7880`
- **Token**: Leave empty for dev mode
- **Room Name**: Any name (e.g., `test-room`)

#### Option B: LiveKit Cloud

1. Sign up at [LiveKit Cloud](https://cloud.livekit.io)
2. Create a new project
3. Get your server URL: `wss://your-project.livekit.cloud`
4. Generate an access token (see below)

### 4. Generate Access Token (Production)

For production use, generate tokens server-side using LiveKit SDK:

```javascript
// Node.js example
const { AccessToken } = require('livekit-server-sdk');

const token = new AccessToken('api-key', 'api-secret', {
  identity: 'user-identity',
});

token.addGrant({
  room: 'room-name',
  roomJoin: true,
  canPublish: true,
  canSubscribe: true,
});

const jwt = token.toJwt();
```

## Usage

### Connecting to a Room

1. Open the application in your browser
2. Fill in the connection form:
   - **LiveKit Server URL**: Your LiveKit server address
   - **Access Token**: JWT token (optional for dev mode)
   - **Room Name**: Name of the room to join
   - **Your Name**: Display name for your avatar
3. Click "Connect to Room"

### Controls

Once connected, you'll see the control panel with these options:

- **Video Toggle**: Turn your camera on/off
- **Audio Toggle**: Mute/unmute your microphone
- **Share Screen**: Share your screen with other participants
- **Disconnect**: Leave the room

### Avatar Grid

The avatar grid displays:
- Your local video feed (marked with "You" badge)
- All remote participants' video feeds
- Real-time status indicators for video and audio
- Participant names

## Project Structure

```
LiveKitRealAvatar/
├── index.html          # Main HTML interface
├── app.js              # LiveKit integration and app logic
├── styles.css          # UI styling and animations
├── package.json        # Project dependencies
├── config.example.js   # Configuration template
└── README.md          # This file
```

## Configuration

Copy `config.example.js` to customize default settings:

```javascript
const config = {
    serverUrl: 'ws://localhost:7880',
    token: '',
    room: {
        name: 'test-room',
        adaptiveStream: true,
        dynacast: true
    }
};
```

## Development

### Running Locally

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

### Building for Production

For production deployment:

1. Serve the files using any static file server
2. Ensure HTTPS is enabled (required for WebRTC)
3. Configure proper CORS headers
4. Implement server-side token generation

### Deployment Options

- **Static Hosting**: Deploy to Netlify, Vercel, GitHub Pages
- **Web Server**: Use Nginx, Apache, or any HTTP server
- **CDN**: CloudFlare, AWS CloudFront

## Browser Support

- Chrome/Edge 74+
- Firefox 70+
- Safari 12.1+
- Opera 62+

## Troubleshooting

### Camera/Microphone Not Working

- Ensure browser has permission to access devices
- Check browser console for errors
- Verify HTTPS is enabled (required for WebRTC)

### Connection Failed

- Verify LiveKit server is running
- Check server URL format (ws:// or wss://)
- Ensure firewall allows WebRTC traffic
- Validate access token if using authentication

### No Video/Audio from Participants

- Check network connectivity
- Verify WebRTC ports are open (UDP)
- Test with different network/browser
- Check LiveKit server logs

## API Reference

### LiveKitAvatarApp Class

Main application class that manages LiveKit connection and UI.

#### Methods

- `connect()` - Connect to LiveKit room
- `disconnect()` - Leave the room
- `toggleVideo()` - Toggle local video on/off
- `toggleAudio()` - Toggle local audio on/off
- `toggleScreenShare()` - Start/stop screen sharing

## Resources

- [LiveKit Documentation](https://docs.livekit.io)
- [LiveKit Client SDK](https://docs.livekit.io/client-sdk-js/)
- [WebRTC Documentation](https://webrtc.org)

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## Support

For issues and questions:
- Check the troubleshooting section
- Review LiveKit documentation
- Open an issue on GitHub
