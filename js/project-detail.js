// Project detail page
async function loadProjectDetail() {
  const urlParams = new URLSearchParams(window.location.search);
  const projectId = urlParams.get('id');

  if (!projectId) {
    showNotFound();
    return;
  }

  try {
    const response = await fetch('./data/projects.json');
    const projects = await response.json();
    const project = projects.find(p => p.id === projectId);

    if (!project) {
      showNotFound();
      return;
    }

    renderProjectDetail(project);
  } catch (error) {
    console.error('Error loading project:', error);
    showNotFound();
  }
}

function showNotFound() {
  const container = document.querySelector('.container');
  if (container) {
    container.innerHTML = `
      <div class="not-found">
        <h1>Project Not Found</h1>
        <p>The project you're looking for doesn't exist.</p>
        <a href="projects.html" class="back-link">← Back to Projects</a>
      </div>
    `;
  }
}

function renderProjectDetail(project) {
  document.title = `${project.title} - Mercenary`;

  const heroThumbnail = document.querySelector('.hero-thumbnail-icon');
  const heroTitle = document.querySelector('.project-hero-title');
  const heroDescription = document.querySelector('.project-hero-description');
  const overviewText = document.querySelector('.overview-text');
  const featuresList = document.querySelector('.features-list');
  const techStack = document.querySelector('.tech-stack');
  const projectLinks = document.querySelector('.project-links');

  if (heroThumbnail) heroThumbnail.textContent = project.thumbnail;
  if (heroTitle) heroTitle.textContent = project.title;
  if (heroDescription) heroDescription.textContent = project.description;
  if (overviewText) overviewText.textContent = project.overview;

  if (featuresList) {
    featuresList.innerHTML = project.features.map(feature => `
      <li class="feature-item">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        <span>${feature}</span>
      </li>
    `).join('');
  }

  if (techStack) {
    techStack.innerHTML = project.tech.map(tech => `
      <span class="tech-badge">${tech}</span>
    `).join('');
  }

  if (projectLinks) {
    projectLinks.innerHTML = `
      ${project.github ? `
        <a href="${project.github}" target="_blank" rel="noopener noreferrer" class="project-link">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path>
          </svg>
          <span>GitHub</span>
        </a>
      ` : ''}
      ${project.demo ? `
        <a href="${project.demo}" target="_blank" rel="noopener noreferrer" class="project-link">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3"></path>
          </svg>
          <span>Live Demo</span>
        </a>
      ` : ''}
      ${project.download ? `
        <a href="${project.download}" download class="project-link">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"></path>
          </svg>
          <span>Download</span>
        </a>
      ` : ''}
    `;
  }
}

document.addEventListener('DOMContentLoaded', loadProjectDetail);

