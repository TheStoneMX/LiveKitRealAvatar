# LiveKit Real Avatar

A real-time video communication application built with LiveKit, Python Flask backend, and interactive avatar display for all participants.

## Features

- Real-time video and audio communication
- Interactive avatar grid displaying all participants
- Live video/audio controls (mute/unmute, camera on/off)
- Screen sharing capability
- Responsive design for mobile and desktop
- Real-time participant status updates
- Beautiful gradient UI with smooth animations
- Secure token generation via Python backend
- RESTful API for LiveKit token management

## Architecture

- **Backend**: Python Flask server with LiveKit SDK integration
- **Frontend**: Vanilla JavaScript with LiveKit Client SDK
- **Real-time**: WebRTC-based video/audio streaming
- **Security**: Server-side token generation

## Prerequisites

- Python 3.8 or higher
- A LiveKit server (local or cloud)
- Modern web browser with WebRTC support

## Quick Start

### 1. Clone and Install

```bash
git clone <repository-url>
cd LiveKitRealAvatar

# Create virtual environment
python -m venv venv

# Activate virtual environment
# On Windows:
venv\Scripts\activate
# On macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 2. Configure Environment

Copy the example environment file and configure:

```bash
cp .env.example .env
```

Edit `.env` file:

```bash
LIVEKIT_URL=ws://localhost:7880
LIVEKIT_API_KEY=devkey
LIVEKIT_API_SECRET=secret
PORT=5000
DEBUG=True
```

### 3. Set Up LiveKit Server

#### Option A: Local Development with Docker

Install and run LiveKit server locally:

```bash
docker run --rm -p 7880:7880 \
  -p 7881:7881 \
  -p 7882:7882/udp \
  -e LIVEKIT_KEYS="devkey: secret" \
  livekit/livekit-server \
  --dev
```

#### Option B: LiveKit Cloud

1. Sign up at [LiveKit Cloud](https://cloud.livekit.io)
2. Create a new project
3. Get your credentials:
   - Server URL: `wss://your-project.livekit.cloud`
   - API Key and Secret from project settings
4. Update your `.env` file with these credentials

### 4. Run the Application

```bash
python app.py
```

The application will start on `http://localhost:5000`

## Usage

### Connecting to a Room

1. Open `http://localhost:5000` in your browser
2. Fill in the connection form:
   - **Room Name**: Name of the room to join (e.g., "test-room")
   - **Your Name**: Display name for your avatar
3. Click "Connect to Room"

The Python backend will automatically generate a secure access token and connect you to the LiveKit server.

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
├── app.py                 # Flask server with LiveKit integration
├── requirements.txt       # Python dependencies
├── .env.example          # Environment configuration template
├── .gitignore            # Git ignore rules
├── README.md             # This file
├── templates/
│   └── index.html        # Main application interface
└── static/
    ├── css/
    │   └── styles.css    # UI styling and animations
    └── js/
        └── app.js        # LiveKit client integration
```

## API Endpoints

### POST /api/token

Generate a LiveKit access token for a participant.

**Request:**
```json
{
  "room_name": "test-room",
  "participant_name": "John Doe"
}
```

**Response:**
```json
{
  "token": "eyJhbGc...",
  "url": "ws://localhost:7880",
  "identity": "John Doe_a1b2c3d4"
}
```

### GET /api/health

Health check endpoint.

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2025-01-15T10:30:00",
  "livekit_url": "ws://localhost:7880"
}
```

### GET /api/config

Get client configuration.

**Response:**
```json
{
  "livekit_url": "ws://localhost:7880",
  "requires_token": true
}
```

## Development

### Running in Development Mode

```bash
# Ensure DEBUG=True in .env
python app.py
```

### Running in Production

For production deployment:

1. Set `DEBUG=False` in `.env`
2. Use a production WSGI server like Gunicorn:

```bash
pip install gunicorn
gunicorn -w 4 -b 0.0.0.0:5000 app:app
```

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `LIVEKIT_URL` | LiveKit server URL | `ws://localhost:7880` |
| `LIVEKIT_API_KEY` | LiveKit API key | `devkey` |
| `LIVEKIT_API_SECRET` | LiveKit API secret | `secret` |
| `PORT` | Server port | `5000` |
| `DEBUG` | Debug mode | `True` |

## Deployment Options

### Docker

Create a `Dockerfile`:

```dockerfile
FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

EXPOSE 5000

CMD ["gunicorn", "-w", "4", "-b", "0.0.0.0:5000", "app:app"]
```

Build and run:

```bash
docker build -t livekit-realavatar .
docker run -p 5000:5000 --env-file .env livekit-realavatar
```

### Cloud Platforms

- **Heroku**: Use `Procfile` with `web: gunicorn app:app`
- **AWS**: Deploy with Elastic Beanstalk or ECS
- **Google Cloud**: Use Cloud Run or App Engine
- **DigitalOcean**: Deploy with App Platform

## Browser Support

- Chrome/Edge 74+
- Firefox 70+
- Safari 12.1+
- Opera 62+

## Troubleshooting

### Camera/Microphone Not Working

- Ensure browser has permission to access devices
- Check browser console for errors
- Verify HTTPS is enabled in production (required for WebRTC)

### Connection Failed

- Verify LiveKit server is running
- Check server URL format in `.env` (ws:// or wss://)
- Ensure firewall allows WebRTC traffic
- Validate API key and secret in `.env`
- Check Python backend logs for errors

### Token Generation Failed

- Verify `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET` are correct
- Check Python backend is running
- Review `/api/health` endpoint for server status

### No Video/Audio from Participants

- Check network connectivity
- Verify WebRTC ports are open (UDP)
- Test with different network/browser
- Check LiveKit server logs

## Security Considerations

- Never expose API keys/secrets in frontend code
- Always generate tokens server-side
- Use HTTPS in production
- Implement rate limiting for token generation
- Add authentication/authorization as needed
- Validate room names and participant names

## Resources

- [LiveKit Documentation](https://docs.livekit.io)
- [LiveKit Python SDK](https://docs.livekit.io/server-sdk-python/)
- [LiveKit Client SDK](https://docs.livekit.io/client-sdk-js/)
- [Flask Documentation](https://flask.palletsprojects.com/)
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
