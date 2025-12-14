// Projects page filtering and rendering
let allProjects = [];

async function loadProjects() {
  try {
    const response = await fetch('./data/projects.json');
    allProjects = await response.json();
    renderProjects('all');
    setupFilters();
  } catch (error) {
    console.error('Error loading projects:', error);
  }
}

function setupFilters() {
  const filterButtons = document.querySelectorAll('.filter-btn');
  filterButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const category = btn.dataset.category;
      filterButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderProjects(category);
    });
  });
}

function renderProjects(category) {
  const filteredProjects = category === 'all' 
    ? allProjects 
    : allProjects.filter(project => project.category === category);

  const grid = document.getElementById('projects-grid');
  if (!grid) return;

  grid.innerHTML = filteredProjects.map((project, index) => `
    <a href="project-detail.html?id=${project.id}" class="project-card fade-in" style="animation-delay: ${index * 0.1}s">
      <div class="project-card-inner">
        <div class="project-thumbnail">
          <span class="thumbnail-icon">${project.thumbnail}</span>
        </div>
        <div class="project-card-content">
          <h3 class="project-card-title">${project.title}</h3>
          <p class="project-card-description">${project.description}</p>
          <div class="project-tech">
            ${project.tech.slice(0, 3).map(tech => `<span class="tech-tag">${tech}</span>`).join('')}
            ${project.tech.length > 3 ? `<span class="tech-tag">+${project.tech.length - 3}</span>` : ''}
          </div>
        </div>
        <div class="project-card-hover">
          <span>View Details</span>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M5 12h14M12 5l7 7-7 7"/>
          </svg>
        </div>
      </div>
    </a>
  `).join('');

  if (filteredProjects.length === 0) {
    grid.innerHTML = '<div class="no-projects fade-in"><p>No projects found in this category.</p></div>';
  }
}

document.addEventListener('DOMContentLoaded', loadProjects);

