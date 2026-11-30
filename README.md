# The Mercenary - Developer Portfolio

A sleek, modern, dark-themed personal development portfolio website built as a static site with vanilla HTML, CSS, and JavaScript.

## Features

- **Dark Theme**: Deep blacks, charcoal grays, and subtle gradients
- **Neon Accents**: Electric blue, teal, purple, and green accent colors
- **Futuristic Design**: Minimal aesthetic with glowing borders and glass-like elements
- **Smooth Animations**: Fade-ins, hover effects, and micro-interactions
- **Responsive**: Fully responsive design for all devices
- **Project Showcase**: Card-based grid layout with filtering
- **Animated Particles**: Interactive particle background on homepage
- **Static Site**: No build process required - pure HTML/CSS/JS

## Tech Stack

- Vanilla HTML5
- CSS3 with custom properties
- Vanilla JavaScript (ES6+)
- No frameworks or build tools required

## Getting Started

### Option 1: Simple HTTP Server

1. Open a terminal in the project directory
2. Start a local server:

**Python 3:**
```bash
python -m http.server 8000
```

**Python 2:**
```bash
python -m SimpleHTTPServer 8000
```

**Node.js (with npx):**
```bash
npx serve .
```

**PHP:**
```bash
php -S localhost:8000
```

3. Open your browser and navigate to `http://localhost:8000`

### Option 2: Direct File Access

Simply open `index.html` in your browser (note: some features like JSON loading may not work without a server).

## Project Structure

```
├── index.html              # Homepage
├── projects.html           # Projects listing page
├── project-detail.html     # Individual project detail page
├── about.html              # About page
├── contact.html            # Contact page
├── css/
│   ├── index.css          # Global styles and variables
│   ├── navigation.css     # Navigation styles
│   ├── footer.css         # Footer styles
│   ├── home.css           # Homepage styles
│   ├── projects.css       # Projects page styles
│   ├── project-detail.css # Project detail styles
│   ├── about.css          # About page styles
│   └── contact.css        # Contact page styles
├── js/
│   ├── navigation.js      # Navigation active state
│   ├── particles.js       # Particle animation
│   ├── projects.js        # Projects filtering and rendering
│   ├── project-detail.js  # Project detail page logic
│   └── contact.js         # Contact form handling
├── data/
│   └── projects.json      # Projects data
└── README.md
```

## Customization

### Adding Projects

Edit `data/projects.json` to add or modify projects:

```json
{
  "id": "unique-id",
  "title": "Project Title",
  "description": "Short description",
  "category": "software",
  "tech": ["Tech1", "Tech2"],
  "thumbnail": "💻",
  "overview": "Detailed overview",
  "features": ["Feature 1", "Feature 2"],
  "github": "https://github.com/...",
  "demo": "https://demo.example.com"
}
```

Categories: `"games"`, `"software"`, `"websites"`, or `"experimental"`

### Changing Colors

Edit CSS variables in `css/index.css`:

```css
:root {
  --accent-blue: #00d4ff;
  --accent-teal: #00ffd1;
  --accent-purple: #b026ff;
  --accent-green: #00ff88;
  /* ... */
}
```

### Updating Content

- **Homepage**: Edit `index.html`
- **About Page**: Edit `about.html`
- **Contact Info**: Edit `contact.html` and footer in each HTML file

## Browser Support

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

## Deployment

This is a static site and can be deployed to any static hosting service:

- **Netlify**: Drag and drop the folder
- **Vercel**: Connect your repository
- **GitHub Pages**: Push to a `gh-pages` branch
- **AWS S3**: Upload files to an S3 bucket
- **Any web server**: Upload files via FTP/SFTP

No build process required!

## License

This project is open source and available for personal use.
