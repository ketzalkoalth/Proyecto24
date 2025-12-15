// --- Constantes y Estado Global ---
const STORY_DURATION_MS = 3000; // 3 segundos
const MAX_WIDTH = 1080;
const MAX_HEIGHT = 1920;
const STORAGE_KEY = 'userStories';
const CADUCITY_MS = 24 * 60 * 60 * 1000; // 24 horas

let stories = [];
let activeStoryIndex = null;
let storyTimer = null;
let touchStartX = 0;

// --- Elementos del DOM ---
const storyListContainer = document.getElementById('story-list-container');
const storyUploadInput = document.getElementById('story-upload-input');
const storyViewerModal = document.getElementById('story-viewer-modal');
const activeStoryImage = document.getElementById('active-story-image');
const progressBarsContainer = document.getElementById('progress-bars-container');
const canvas = document.getElementById('image-resize-canvas');

// --- Funciones de Almacenamiento ---

function loadStories() {
    const storedStories = localStorage.getItem(STORAGE_KEY);
    if (storedStories) {
        const allStories = JSON.parse(storedStories);
        const now = Date.now();
        
        // Filtrar y eliminar historias caducadas (más de 24h)
        const validStories = allStories.filter(story => (now - story.timestamp) < CADUCITY_MS);
        stories = validStories;
        
        // Guardar la lista filtrada de nuevo
        saveStories(); 
    }
    renderStoryList();
}

function saveStories() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stories));
}

// --- Renderizado de la Lista de Historias (Círculos) ---

function renderStoryList() {
    // Mantener el botón de añadir y limpiar las historias existentes
    const existingStories = storyListContainer.querySelectorAll('.story-circle');
    existingStories.forEach(el => el.remove());

    stories.forEach((story, index) => {
        const circle = document.createElement('div');
        circle.classList.add('story-circle');
        circle.dataset.index = index;

        // Aquí se puede añadir una imagen de perfil si la tuviéramos
        // circle.style.backgroundImage = `url(${story.base64Image})`;
        // circle.style.backgroundSize = 'cover';

        circle.addEventListener('click', () => openStoryViewer(index));
        
        // Insertar después del botón de añadir (que es el primer hijo)
        storyListContainer.appendChild(circle);
    });
}

// --- Visor de Historias (Modal) ---

function openStoryViewer(index) {
    if (stories.length === 0) return;
    
    storyViewerModal.classList.remove('hidden');
    activeStoryIndex = index;
    displayActiveStory();
    setupStoryNavigation();
}

window.closeStoryViewer = function() {
    storyViewerModal.classList.add('hidden');
    activeStoryIndex = null;
    clearTimeout(storyTimer);
    storyTimer = null;
    
    // Limpiar eventos de navegación para evitar memory leaks
    storyViewerModal.removeEventListener('touchstart', handleTouchStart);
    storyViewerModal.removeEventListener('touchend', handleTouchEnd);
}

function displayActiveStory() {
    if (activeStoryIndex === null || activeStoryIndex >= stories.length) {
        return closeStoryViewer();
    }
    
    clearTimeout(storyTimer);

    // 1. Mostrar la imagen activa
    activeStoryImage.src = stories[activeStoryIndex].base64Image;

    // 2. Renderizar las barras de progreso
    renderProgressBars();

    // 3. Configurar el temporizador para avanzar
    storyTimer = setTimeout(() => {
        goToNextStory();
    }, STORY_DURATION_MS);
}

function renderProgressBars() {
    progressBarsContainer.innerHTML = '';
    const totalStories = stories.length;

    stories.forEach((story, index) => {
        const barSlot = document.createElement('div');
        barSlot.classList.add('progress-bar-slot');
        const progressBar = document.createElement('div');
        progressBar.classList.add('progress-fill');
        barSlot.appendChild(progressBar);
        
        if (index < activeStoryIndex) {
            // Historia ya vista
            barSlot.classList.add('filled');
        } else if (index === activeStoryIndex) {
            // Historia activa: aplicar la animación
            barSlot.classList.add('active');
        }
        
        progressBarsContainer.appendChild(barSlot);
    });
}

// --- Navegación ---

window.goToNextStory = function() {
    if (activeStoryIndex < stories.length - 1) {
        activeStoryIndex++;
        displayActiveStory();
    } else {
        closeStoryViewer();
    }
}

window.goToPreviousStory = function() {
    if (activeStoryIndex > 0) {
        activeStoryIndex--;
        displayActiveStory();
    } else {
        // Opción: reiniciar la historia actual si está al principio
        displayActiveStory();
    }
}

// --- Subida y Redimensionamiento de Imagen ---

storyUploadInput.addEventListener('change', (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
            let width = img.width;
            let height = img.height;

            // 1. Calcular nuevas dimensiones para cumplir con los límites
            if (width > MAX_WIDTH || height > MAX_HEIGHT) {
                const ratio = Math.min(MAX_WIDTH / width, MAX_HEIGHT / height);
                width *= ratio;
                height *= ratio;
            }
            
            // 2. Redimensionar usando Canvas
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);

            // 3. Convertir a Base64 con compresión (jpeg, 0.8)
            const newBase64 = canvas.toDataURL('image/jpeg', 0.8);
            
            const newStory = {
                id: Date.now().toString(),
                base64Image: newBase64,
                timestamp: Date.now(),
            };
            
            stories.push(newStory);
            saveStories();
            renderStoryList();
            
            // Limpiar el input para permitir subir el mismo archivo
            event.target.value = '';
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
});

// --- Manejo de Deslizamiento (Swiping) ---

function handleTouchStart(event) {
    // Almacena la posición X inicial del toque
    touchStartX = event.touches[0].clientX;
}

function handleTouchEnd(event) {
    if (touchStartX === 0) return;

    const touchEndX = event.changedTouches[0].clientX;
    const diffX = touchEndX - touchStartX;
    const swipeThreshold = 50; // Mínimo de píxeles para considerar un deslizamiento

    if (diffX > swipeThreshold) {
        // Deslizamiento a la derecha (ir a historia anterior)
        goToPreviousStory();
    } else if (diffX < -swipeThreshold) {
        // Deslizamiento a la izquierda (ir a historia siguiente)
        goToNextStory();
    }

    // Resetear el inicio del toque
    touchStartX = 0;
}

function setupStoryNavigation() {
    // Añadir listeners de toque/swipe
    storyViewerModal.addEventListener('touchstart', handleTouchStart);
    storyViewerModal.addEventListener('touchend', handleTouchEnd);
}

// --- Inicialización ---

document.addEventListener('DOMContentLoaded', loadStories);