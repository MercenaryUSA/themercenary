// Contact form handling
document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('contact-form');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    
    // In a real application, you would send this to a backend
    const statusDiv = document.createElement('div');
    statusDiv.className = 'form-status success';
    statusDiv.textContent = 'Message sent successfully!';
    
    form.appendChild(statusDiv);
    form.reset();
    
    setTimeout(() => {
      statusDiv.remove();
    }, 3000);
  });
});

