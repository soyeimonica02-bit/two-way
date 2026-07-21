// Two-Way Mobile Application JavaScript SPA Logic - V2 Upgrade

// ==========================================
// 1. APP STATE MANAGEMENT
// ==========================================
const AppState = {
    token: null,
    currentUser: null, // { name, email, role, id, subscription, coachSettings, parentProfile, themes }
    settings: {
        darkMode: false,
        language: 'en',
        notifications: true
    },
    currentChatSession: null, // Active conversation session data
    activeCustomTheme: null, // Custom theme styling
    
    init() {
        const savedToken = localStorage.getItem('tw_token');
        const savedUser = localStorage.getItem('tw_user');
        const savedSettings = localStorage.getItem('tw_settings');
        
        if (savedToken) this.token = savedToken;
        if (savedUser) this.currentUser = JSON.parse(savedUser);
        if (savedSettings) {
            this.settings = JSON.parse(savedSettings);
        }
        
        this.applyTheme();
    },
    
    saveSession(token, user) {
        this.token = token;
        this.currentUser = user;
        localStorage.setItem('tw_token', token);
        localStorage.setItem('tw_user', JSON.stringify(user));
        this.applyTheme();
    },
    
    updateCachedUser(user) {
        this.currentUser = user;
        localStorage.setItem('tw_user', JSON.stringify(user));
        this.applyTheme();
    },
    
    saveSettings(settings) {
        this.settings = { ...this.settings, ...settings };
        localStorage.setItem('tw_settings', JSON.stringify(this.settings));
        this.applyTheme();
    },
    
    applyTheme() {
        const html = document.documentElement;
        
        // Handle dark mode class
        if (this.settings.darkMode) {
            html.classList.add('dark');
        } else {
            html.classList.remove('dark');
        }

        // Apply theme color sets
        const theme = this.currentUser?.themes?.current || 'light';
        const phone = document.getElementById('phone-container');
        if (!phone) return;

        // Reset theme attributes
        phone.style.setProperty('--color-primary', '#526069');
        phone.style.setProperty('--color-secondary', '#655b68');
        phone.style.setProperty('--color-tertiary', '#556158');
        
        if (theme === 'midnight') {
            phone.style.setProperty('--color-primary', '#1e293b');
            phone.style.setProperty('--color-secondary', '#4f46e5');
            phone.style.setProperty('--color-tertiary', '#06b6d4');
        } else if (theme === 'ocean') {
            phone.style.setProperty('--color-primary', '#0284c7');
            phone.style.setProperty('--color-secondary', '#0d9488');
            phone.style.setProperty('--color-tertiary', '#0f766e');
        } else if (theme === 'forest') {
            phone.style.setProperty('--color-primary', '#15803d');
            phone.style.setProperty('--color-secondary', '#4d7c0f');
            phone.style.setProperty('--color-tertiary', '#0369a1');
        } else if (theme === 'lavender') {
            phone.style.setProperty('--color-primary', '#7c3aed');
            phone.style.setProperty('--color-secondary', '#db2777');
            phone.style.setProperty('--color-tertiary', '#059669');
        } else if (theme === 'sunset') {
            phone.style.setProperty('--color-primary', '#ea580c');
            phone.style.setProperty('--color-secondary', '#db2777');
            phone.style.setProperty('--color-tertiary', '#ca8a04');
        } else if (theme === 'custom' && this.currentUser?.themes?.customSelected) {
            const custom = this.currentUser.themes.custom.find(c => c.id === this.currentUser.themes.customSelected);
            if (custom) {
                phone.style.setProperty('--color-primary', custom.primary);
                phone.style.setProperty('--color-secondary', custom.secondary);
                phone.style.setProperty('--color-tertiary', custom.tertiary);
            }
        }
    },
    
    logout() {
        this.token = null;
        this.currentUser = null;
        localStorage.removeItem('tw_token');
        localStorage.removeItem('tw_user');
        window.location.hash = '#welcome';
    }
};

// ==========================================
// 2. WEBGL SHADER BACKGROUND
// ==========================================
let shaderProgram = null;
let glContext = null;
let animationFrameId = null;

function initWebGLShader() {
    const canvas = document.getElementById('shader-canvas');
    if (!canvas) return;

    if (animationFrameId) cancelAnimationFrame(animationFrameId);

    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) {
        canvas.style.display = 'none';
        return;
    }
    glContext = gl;

    function syncSize() {
        const container = document.getElementById('phone-container');
        if (container) {
            canvas.width = container.clientWidth || 375;
            canvas.height = container.clientHeight || 812;
        }
    }
    syncSize();
    window.removeEventListener('resize', syncSize);
    window.addEventListener('resize', syncSize);

    const vsSource = `
        attribute vec2 a_position;
        varying vec2 v_texCoord;
        void main() {
            v_texCoord = a_position * 0.5 + 0.5;
            gl_Position = vec4(a_position, 0.0, 1.0);
        }
    `;

    const fsSource = `
        precision highp float;
        uniform float u_time;
        uniform vec2 u_resolution;
        uniform float u_dark_mode;

        void main() {
            vec2 uv = gl_FragCoord.xy / u_resolution.xy;
            float pulse = sin(u_time * 0.4) * 0.5 + 0.5;
            
            vec3 colorLight1 = vec3(0.89, 0.95, 0.99); // Soft Blue
            vec3 colorLight2 = vec3(0.95, 0.90, 0.96); // Lavender
            
            vec3 colorDark1 = vec3(0.12, 0.15, 0.18); 
            vec3 colorDark2 = vec3(0.16, 0.13, 0.17);

            vec3 baseColor1 = mix(colorLight1, colorDark1, u_dark_mode);
            vec3 baseColor2 = mix(colorLight2, colorDark2, u_dark_mode);
            
            float dist = distance(uv, vec2(0.5 + 0.25 * cos(u_time * 0.25), 0.5 + 0.25 * sin(u_time * 0.3)));
            float blob = smoothstep(0.55 + 0.05 * pulse, 0.0, dist);
            
            vec3 finalColor = mix(baseColor1, baseColor2, blob + uv.y * 0.15);
            gl_FragColor = vec4(finalColor, 1.0);
        }
    `;

    function compileShader(gl, source, type) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            console.error('Shader compilation error: ', gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
            return null;
        }
        return shader;
    }

    const vs = compileShader(gl, vsSource, gl.VERTEX_SHADER);
    const fs = compileShader(gl, fsSource, gl.FRAGMENT_SHADER);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error('Shader linking error: ', gl.getProgramInfoLog(program));
        return;
    }
    shaderProgram = program;
    gl.useProgram(program);

    const vertices = new Float32Array([
        -1, -1,  1, -1, -1,  1,
        -1,  1,  1, -1,  1,  1,
    ]);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

    const positionLoc = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(positionLoc);
    gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(program, 'u_time');
    const uRes = gl.getUniformLocation(program, 'u_resolution');
    const uDarkMode = gl.getUniformLocation(program, 'u_dark_mode');

    function render(time) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.useProgram(program);
        gl.uniform1f(uTime, time * 0.001);
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform1f(uDarkMode, AppState.settings.darkMode ? 1.0 : 0.0);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
        animationFrameId = requestAnimationFrame(render);
    }
    render(0);
}

// ==========================================
// 2.5 VOICE INPUT WRAPPER
// ==========================================
class VoiceInput {
    constructor(onResult, onError, onStart, onEnd) {
        this.recognition = null;
        this.isRecording = false;

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (SpeechRecognition) {
            this.recognition = new SpeechRecognition();
            this.recognition.continuous = false;
            this.recognition.interimResults = false;
            this.recognition.lang = 'en-US';

            this.recognition.onstart = () => {
                this.isRecording = true;
                if (onStart) onStart();
            };

            this.recognition.onresult = (event) => {
                const transcript = event.results[0][0].transcript;
                if (onResult) onResult(transcript);
            };

            this.recognition.onerror = (event) => {
                this.isRecording = false;
                if (onError) onError(event.error);
            };

            this.recognition.onend = () => {
                this.isRecording = false;
                if (onEnd) onEnd();
            };
        }
    }

    start() {
        if (this.recognition && !this.isRecording) {
            this.recognition.start();
        }
    }

    stop() {
        if (this.recognition && this.isRecording) {
            this.recognition.stop();
        }
    }

    toggle() {
        if (this.isRecording) {
            this.stop();
        } else {
            this.start();
        }
    }

    isSupported() {
        return !!this.recognition;
    }
}

// ==========================================
// 3. TOAST & MODAL ENGINE
// ==========================================
function showToast(text, icon = 'info', duration = 3000) {
    const toast = document.getElementById('toast');
    const toastText = document.getElementById('toast-text');
    const toastIcon = document.getElementById('toast-icon');
    if (!toast) return;

    toastText.textContent = text;
    toastIcon.textContent = icon;
    
    toast.style.opacity = '1';
    toast.style.pointerEvents = 'auto';
    toast.style.transform = 'translate(-50%, 0) translateY(0)';

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.pointerEvents = 'none';
        toast.style.transform = 'translate(-50%, -10px)';
    }, duration);
}

function showModal(title, contentHtml, onConfirm = null, confirmText = 'Confirm', cancelText = 'Cancel') {
    const container = document.getElementById('modal-container');
    const content = document.getElementById('modal-content');
    if (!container || !content) return;

    content.innerHTML = `
        <h3 class="font-headline-md text-headline-md text-on-surface mb-3">${title}</h3>
        <div class="font-body-md text-body-md text-on-surface-variant mb-6 leading-relaxed">
            ${contentHtml}
        </div>
        <div class="flex items-center justify-end gap-3">
            <button id="modal-cancel-btn" class="h-10 px-4 rounded-full font-label-md text-outline hover:bg-surface-container transition-all">
                ${cancelText}
            </button>
            <button id="modal-confirm-btn" class="h-10 px-5 rounded-full font-label-md bg-primary text-on-primary shadow hover:opacity-90 active:scale-95 transition-all">
                ${confirmText}
            </button>
        </div>
    `;

    container.style.opacity = '1';
    container.style.pointerEvents = 'auto';
    content.style.transform = 'scale(1)';

    const close = () => {
        container.style.opacity = '0';
        container.style.pointerEvents = 'none';
        content.style.transform = 'scale(0.9)';
    };

    document.getElementById('modal-cancel-btn').onclick = close;
    document.getElementById('modal-confirm-btn').onclick = () => {
        if (onConfirm) onConfirm();
        close();
    };
}

// ==========================================
// 4. API CALL ENGINE
// ==========================================
async function apiCall(endpoint, method = 'GET', body = null) {
    const headers = {
        'Content-Type': 'application/json'
    };
    if (AppState.token) {
        headers['Authorization'] = `Bearer ${AppState.token}`;
    }

    try {
        const config = { method, headers };
        if (body) {
            config.body = JSON.stringify(body);
        }
        const res = await fetch(endpoint, config);
        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.error || 'Server request error.');
        }
        return data;
    } catch (err) {
        showToast(err.message, 'error_outline');
        throw err;
    }
}

async function callGemini(contents, systemInstruction) {
    try {
        const payload = {
            contents,
            systemInstruction
        };
        const data = await apiCall('/api/ai', 'POST', payload);
        if (!data || !data.reply) {
            throw new Error("Invalid response from Nova.");
        }
        return data.reply;
    } catch (err) {
        console.error("AI Error:", err);
        showToast("Nova is taking a moment to think. Please try again.", "error_outline");
        throw err;
    }
}

// ==========================================
// 5. SPA ROUTER
// ==========================================
const Router = {
    routes: {},
    currentRoute: '',

    init() {
        window.addEventListener('hashchange', () => this.handleHashChange());
        this.handleHashChange();
    },

    register(route, renderFn) {
        this.routes[route] = renderFn;
    },

    handleHashChange() {
        let hash = window.location.hash || '#splash';
        this.currentRoute = hash;
        
        const bottomNav = document.getElementById('bottom-nav');

        // Route Guard
        const guestRoutes = ['#splash', '#welcome', '#login', '#signup', '#forgot', '#verify-code', '#reset-password'];
        if (!guestRoutes.includes(hash) && !AppState.token) {
            window.location.hash = '#welcome';
            return;
        }

        if (guestRoutes.includes(hash)) {
            bottomNav.classList.add('translate-y-full');
        } else {
            bottomNav.classList.remove('translate-y-full');
            const cleanRouteName = hash.split('?')[0].replace('#', '');
            document.querySelectorAll('.nav-item').forEach(btn => {
                const routeAttr = btn.getAttribute('data-route');
                if (cleanRouteName === routeAttr || (cleanRouteName === 'settings' && routeAttr === 'profile') || (cleanRouteName === 'theme-builder' && routeAttr === 'profile')) {
                    btn.classList.add('active', 'text-primary', 'dark:text-[#bac9d3]');
                    btn.classList.remove('text-outline', 'dark:text-outline-variant');
                } else {
                    btn.classList.remove('active', 'text-primary', 'dark:text-[#bac9d3]');
                    btn.classList.add('text-outline', 'dark:text-outline-variant');
                }
            });
        }

        const render = this.routes[hash.split('?')[0]];
        if (render) {
            const container = document.getElementById('screen-container');
            container.innerHTML = '';
            container.scrollTop = 0;
            
            const viewElement = render();
            if (viewElement) {
                container.appendChild(viewElement);
            }
        } else {
            window.location.hash = '#welcome';
        }
    }
};

// Bind Nav Buttons
document.querySelectorAll('.nav-item').forEach(button => {
    button.addEventListener('click', () => {
        const route = button.getAttribute('data-route');
        window.location.hash = `#${route}`;
    });
});

// ==========================================
// 6. SCREEN DEFINITIONS & CONTROLLERS
// ==========================================

// Splash
Router.register('#splash', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up flex flex-col items-center justify-between h-full py-20 px-container-padding text-center relative z-10';
    view.innerHTML = `
        <div class="h-12"></div>
        <div class="flex flex-col items-center gap-element-gap">
            <div class="w-32 h-32 rounded-full overflow-hidden bg-white/20 dark:bg-white/5 backdrop-blur-md p-4 animate-soft-pulse">
                <img alt="Two-Way Logo" class="w-full h-full object-contain" src="logo.png"/>
            </div>
            <div class="space-y-base mt-2">
                <h1 class="font-headline-lg-mobile text-headline-lg-mobile text-primary dark:text-primary-fixed tracking-tight">Two-Way</h1>
                <p class="font-body-md text-body-md text-on-surface-variant max-w-[240px] leading-relaxed italic opacity-85">"Helping families understand each other."</p>
            </div>
        </div>
        <div class="w-full flex flex-col items-center gap-element-gap">
            <div class="w-48 h-[4px] bg-surface-container dark:bg-white/10 rounded-full overflow-hidden relative">
                <div class="absolute h-full bg-primary dark:bg-primary-fixed rounded-full animate-progress opacity-70"></div>
            </div>
            <span class="font-label-md text-label-md text-outline dark:text-outline-variant tracking-widest uppercase opacity-60">Initializing safe space</span>
        </div>
    `;

    setTimeout(() => {
        if (Router.currentRoute === '#splash') {
            window.location.hash = AppState.token ? '#home' : '#welcome';
        }
    }, 3200);

    return view;
});

// Welcome
Router.register('#welcome', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up flex flex-col items-center justify-between h-full py-16 px-container-padding text-center relative z-10';
    view.innerHTML = `
        <div class="h-8"></div>
        <div class="flex flex-col items-center gap-element-gap">
            <div class="w-24 h-24 rounded-full overflow-hidden bg-white/10 p-3 custom-shadow mb-2">
                <img alt="Two-Way Logo" class="w-full h-full object-contain" src="logo.png"/>
            </div>
            <h1 class="font-headline-lg text-headline-lg text-on-surface font-semibold">Welcome to Two-Way</h1>
            <p class="font-body-md text-body-md text-on-surface-variant max-w-[280px] leading-relaxed">
                Connect and communicate effectively. Translate difficult emotions, practice hard discussions, and understand your family's perspective.
            </p>
        </div>
        <div class="w-full space-y-4 max-w-xs">
            <button onclick="window.location.hash='#signup'" class="w-full h-touch-target bg-primary text-on-primary font-label-md text-label-md rounded-full shadow-lg hover:opacity-90 active:scale-95 transition-all flex items-center justify-center gap-2">
                Get Started
                <span class="material-symbols-outlined text-[20px]">arrow_forward</span>
            </button>
            <button onclick="window.location.hash='#login'" class="w-full h-touch-target bg-surface-container-lowest dark:bg-[#2a2c2c] text-on-surface font-label-md text-label-md rounded-full shadow border border-[#eeeeee]/50 dark:border-white/5 hover:bg-[#f3f3f4] active:scale-95 transition-all flex items-center justify-center">
                Sign In
            </button>
        </div>
    `;
    return view;
});

// Sign Up
// Sign Up
let signupEmailTemp = ''; // cache email for verification flow
Router.register('#signup', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up flex flex-col justify-center min-h-full px-container-padding py-10 relative z-10';
    let currentStep = 1;
    let selectedRoleType = ''; // 'teen' or 'supporter'
    let selectedRole = ''; // 'teen', 'parent', 'guardian', etc.

    function renderStep() {
        if (currentStep === 1) {
            view.innerHTML = `
                <div class="w-full max-w-sm mx-auto fade-in-up">
                    <div class="text-center mb-6">
                        <div class="inline-flex items-center justify-center w-12 h-12 rounded-full bg-primary-fixed mb-2 custom-shadow">
                            <span class="material-symbols-outlined text-primary text-2xl">bubble_chart</span>
                        </div>
                        <h1 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface mb-1 font-semibold">Join Two-Way</h1>
                        <p class="font-body-md text-body-md text-on-surface-variant max-w-xs mx-auto">Creating a safe space for clear communication.</p>
                    </div>

                    <div class="mb-6">
                        <h2 class="font-headline-md text-headline-md text-on-surface mb-4 text-center">Who are you joining as?</h2>
                        <div class="space-y-3">
                            <button id="type-teen" class="w-full flex items-center p-4 rounded-2xl bg-surface-container-lowest dark:bg-[#1a1c1c] border-2 border-transparent hover:border-primary transition-all duration-300 custom-shadow group">
                                <div class="w-12 h-12 rounded-full bg-secondary-container flex items-center justify-center mr-4">
                                    <span class="material-symbols-outlined text-on-secondary-container text-2xl">sentiment_satisfied</span>
                                </div>
                                <div class="text-left">
                                    <span class="block font-label-lg text-label-lg text-on-surface">Teen</span>
                                    <span class="block font-body-md text-[12px] text-on-surface-variant">I want to communicate better</span>
                                </div>
                            </button>
                            <button id="type-supporter" class="w-full flex items-center p-4 rounded-2xl bg-surface-container-lowest dark:bg-[#1a1c1c] border-2 border-transparent hover:border-primary transition-all duration-300 custom-shadow group">
                                <div class="w-12 h-12 rounded-full bg-tertiary-container flex items-center justify-center mr-4">
                                    <span class="material-symbols-outlined text-on-tertiary-container text-2xl">volunteer_activism</span>
                                </div>
                                <div class="text-left">
                                    <span class="block font-label-lg text-label-lg text-on-surface">Supporting Someone</span>
                                    <span class="block font-body-md text-[12px] text-on-surface-variant">I'm here to support a teen</span>
                                </div>
                            </button>
                        </div>
                    </div>
                    <div class="text-center mt-6">
                        <p class="font-body-md text-body-md text-on-surface-variant">Already have an account? <a href="#login" class="text-primary font-semibold hover:underline">Sign In</a></p>
                    </div>
                </div>
            `;
            view.querySelector('#type-teen').onclick = () => {
                selectedRoleType = 'teen';
                selectedRole = 'teen';
                currentStep = 3; 
                renderStep();
            };
            view.querySelector('#type-supporter').onclick = () => {
                selectedRoleType = 'supporter';
                currentStep = 2; 
                renderStep();
            };
        } else if (currentStep === 2) {
            view.innerHTML = `
                <div class="w-full max-w-sm mx-auto fade-in-up">
                    <button id="back-btn" class="mb-4 flex items-center text-on-surface-variant hover:text-primary transition-colors">
                        <span class="material-symbols-outlined mr-1">arrow_back</span>
                        <span class="font-label-md">Back</span>
                    </button>
                    <h2 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface mb-2 font-semibold text-center">How do you support them?</h2>
                    <p class="font-body-md text-body-md text-on-surface-variant text-center mb-6">Select your relationship</p>
                    
                    <div class="space-y-3 mb-6">
                        ${['Parent', 'Guardian', 'Trusted Adult', 'Sibling', 'Partner'].map(role => `
                            <button data-role="${role.toLowerCase().replace(' ', '-')}" class="role-select-btn w-full p-4 rounded-2xl bg-surface-container-lowest dark:bg-[#1a1c1c] border border-[#eeeeee]/50 dark:border-white/5 hover:border-primary transition-all duration-300 custom-shadow text-left font-label-lg text-on-surface flex items-center justify-between">
                                ${role}
                                <span class="material-symbols-outlined text-outline">chevron_right</span>
                            </button>
                        `).join('')}
                    </div>
                </div>
            `;
            view.querySelector('#back-btn').onclick = () => {
                currentStep = 1;
                renderStep();
            };
            view.querySelectorAll('.role-select-btn').forEach(btn => {
                btn.onclick = () => {
                    selectedRole = btn.getAttribute('data-role');
                    currentStep = 3;
                    renderStep();
                };
            });
        } else if (currentStep === 3) {
            view.innerHTML = `
                <div class="w-full max-w-sm mx-auto fade-in-up">
                    <button id="back-btn" class="mb-4 flex items-center text-on-surface-variant hover:text-primary transition-colors">
                        <span class="material-symbols-outlined mr-1">arrow_back</span>
                        <span class="font-label-md">Back</span>
                    </button>
                    <h2 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface mb-1 font-semibold text-center">Create Account</h2>
                    <p class="font-body-md text-body-md text-on-surface-variant text-center mb-6 capitalize">Joining as ${selectedRole.replace('-', ' ')}</p>

                    <form id="signup-form" class="space-y-3.5">
                        <input type="text" id="signup-name" required placeholder="Full Name" class="w-full h-11 px-5 rounded-2xl bg-surface-container-lowest dark:bg-[#202222] border-none font-body-md text-body-md text-on-surface custom-shadow dark:text-white">
                        <input type="text" id="signup-username" required placeholder="Username" class="w-full h-11 px-5 rounded-2xl bg-surface-container-lowest dark:bg-[#202222] border-none font-body-md text-body-md text-on-surface custom-shadow dark:text-white">
                        <input type="email" id="signup-email" required placeholder="Email Address" class="w-full h-11 px-5 rounded-2xl bg-surface-container-lowest dark:bg-[#202222] border-none font-body-md text-body-md text-on-surface custom-shadow dark:text-white">
                        <input type="password" id="signup-password" required placeholder="Create Password" class="w-full h-11 px-5 rounded-2xl bg-surface-container-lowest dark:bg-[#202222] border-none font-body-md text-body-md text-on-surface custom-shadow dark:text-white">
                        <input type="password" id="signup-confirm-password" required placeholder="Confirm Password" class="w-full h-11 px-5 rounded-2xl bg-surface-container-lowest dark:bg-[#202222] border-none font-body-md text-body-md text-on-surface custom-shadow dark:text-white">
                        
                        ${selectedRole === 'teen' ? `
                            <div class="grid grid-cols-2 gap-3">
                                <input type="number" id="signup-age" required min="13" max="120" placeholder="Age (Min 13)" class="w-full h-11 px-5 rounded-2xl bg-surface-container-lowest dark:bg-[#202222] border-none font-body-md text-body-md text-on-surface custom-shadow dark:text-white">
                                <input type="date" id="signup-birthday" required placeholder="Birthday" class="w-full h-11 px-5 rounded-2xl bg-surface-container-lowest dark:bg-[#202222] border-none font-body-md text-body-md text-on-surface custom-shadow dark:text-white text-[12px] uppercase">
                            </div>
                            <select id="signup-gender" required class="w-full h-11 px-5 rounded-2xl bg-surface-container-lowest dark:bg-[#202222] border-none font-body-md text-body-md text-on-surface custom-shadow dark:text-white">
                                <option value="" disabled selected>Select Gender</option>
                                <option value="male">Male</option>
                                <option value="female">Female</option>
                                <option value="non-binary">Non-binary</option>
                                <option value="prefer-not-to-say">Prefer not to say</option>
                            </select>
                        ` : ''}

                        <div class="flex items-start gap-2 pt-2">
                            <input type="checkbox" id="terms-check" required class="mt-1 w-4 h-4 text-primary rounded border-[#cccccc] focus:ring-primary bg-surface-container-lowest">
                            <label for="terms-check" class="font-body-md text-[12px] text-on-surface-variant leading-tight">
                                I agree to the <a href="#privacy-policy" class="text-primary hover:underline font-semibold">Privacy Policy</a> and <a href="#terms-of-service" class="text-primary hover:underline font-semibold">Terms of Service</a>.
                            </label>
                        </div>
                        
                        <div class="pt-2">
                            <button type="submit" id="signup-submit-btn" class="w-full h-touch-target bg-primary text-on-primary font-label-md text-label-md rounded-full shadow-lg hover:opacity-90 active:scale-95 transition-all flex items-center justify-center gap-2">
                                Register Account
                                <span class="material-symbols-outlined text-[20px]">arrow_forward</span>
                            </button>
                        </div>
                    </form>
                </div>
            `;
            
            view.querySelector('#back-btn').onclick = () => {
                if (selectedRoleType === 'teen') currentStep = 1;
                else currentStep = 2;
                renderStep();
            };

            view.querySelector('#signup-form').onsubmit = async (e) => {
                e.preventDefault();
                const name = view.querySelector('#signup-name').value.trim();
                const username = view.querySelector('#signup-username').value.trim();
                const email = view.querySelector('#signup-email').value.trim();
                const password = view.querySelector('#signup-password').value;
                const confirmPassword = view.querySelector('#signup-confirm-password').value;
                const submitBtn = view.querySelector('#signup-submit-btn');
                
                if (password !== confirmPassword) {
                    showToast('Passwords do not match.', 'warning');
                    return;
                }

                let age = null;
                let birthday = null;
                let gender = null;

                if (selectedRole === 'teen') {
                    age = parseInt(view.querySelector('#signup-age').value);
                    birthday = view.querySelector('#signup-birthday').value;
                    gender = view.querySelector('#signup-gender').value;

                    if (age < 13) {
                        showToast('Minimum age requirement is 13 years.', 'warning');
                        return;
                    }
                }

                submitBtn.disabled = true;
                submitBtn.innerHTML = '<span class="material-symbols-outlined animate-spin text-[20px]">sync</span> Sending code...';

                try {
                    const payload = { name, username, email, role: selectedRole, password };
                    if (selectedRole === 'teen') {
                        payload.age = age;
                        payload.birthday = birthday;
                        payload.gender = gender;
                    }

                    const res = await apiCall('/api/auth/signup', 'POST', payload);
                    signupEmailTemp = email;
                    showToast('Verification code sent to your email!', 'check_circle');
                    window.location.hash = '#verify-code';
                } catch {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = 'Register Account <span class="material-symbols-outlined text-[20px]">arrow_forward</span>';
                }
            };
        }
    }

    renderStep();
    return view;
});

// Verification Code Entry
Router.register('#verify-code', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up flex flex-col justify-center min-h-full px-container-padding py-10 relative z-10';
    view.innerHTML = `
        <div class="w-full max-w-sm mx-auto">
            <div class="text-center mb-8">
                <div class="inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary-fixed mb-4 custom-shadow">
                    <span class="material-symbols-outlined text-primary text-2xl">verified_user</span>
                </div>
                <h1 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface mb-2 font-semibold">Verify Account</h1>
                <p class="font-body-md text-body-md text-on-surface-variant max-w-xs mx-auto">Enter the 6-digit code sent to your email address: <strong>${signupEmailTemp || 'your email'}</strong></p>
            </div>

            <form id="verify-form" class="space-y-4">
                <input type="text" id="verify-code-input" required maxlength="6" placeholder="Verification Code" class="w-full h-12 text-center text-xl font-bold tracking-widest rounded-2xl bg-surface-container-lowest dark:bg-[#202222] border-none font-body-md text-on-surface custom-shadow dark:text-white">
                
                <button type="submit" class="w-full h-touch-target bg-primary text-on-primary font-label-md text-label-md rounded-full shadow-lg hover:opacity-90 active:scale-95 transition-all flex items-center justify-center">
                    Verify Code
                </button>
            </form>

            <div class="text-center mt-8 space-y-2">
                <button id="resend-code-btn" class="text-primary font-semibold hover:underline">Resend Code</button>
                <p><a href="#signup" class="text-outline hover:underline">Back to Signup</a></p>
            </div>
        </div>
    `;

    view.querySelector('#verify-form').onsubmit = async (e) => {
        e.preventDefault();
        const code = view.querySelector('#verify-code-input').value.trim();
        try {
            const res = await apiCall('/api/auth/verify', 'POST', { email: signupEmailTemp, code });
            AppState.saveSession(res.token, res.user);
            showToast('Account activated successfully!', 'verified');
            window.location.hash = '#home';
        } catch {}
    };

    view.querySelector('#resend-code-btn').onclick = async () => {
        try {
            await apiCall('/api/auth/resend', 'POST', { email: signupEmailTemp });
            showToast('Verification code resent to your email.', 'mail');
        } catch {}
    };

    return view;
});

// Login
Router.register('#login', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up flex flex-col justify-center min-h-full px-container-padding py-10 relative z-10';
    view.innerHTML = `
        <div class="w-full max-w-sm mx-auto">
            <div class="text-center mb-8">
                <div class="inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary-fixed mb-4 custom-shadow">
                    <span class="material-symbols-outlined text-primary text-2xl">lock</span>
                </div>
                <h1 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface mb-2 font-semibold">Welcome Back</h1>
                <p class="font-body-md text-body-md text-on-surface-variant max-w-xs mx-auto">Access your safe dialogue assistant and practice space.</p>
            </div>

            <form id="login-form" class="space-y-4">
                <input type="email" id="login-email" required placeholder="Email Address" class="w-full h-11 px-5 rounded-2xl bg-surface-container-lowest dark:bg-[#202222] border-none font-body-md text-body-md text-on-surface custom-shadow dark:text-white">
                <input type="password" id="login-password" required placeholder="Password" class="w-full h-11 px-5 rounded-2xl bg-surface-container-lowest dark:bg-[#202222] border-none font-body-md text-body-md text-on-surface custom-shadow dark:text-white">
                
                <div class="text-right px-1">
                    <a href="#forgot" class="font-label-md text-label-md text-primary hover:underline">Forgot password?</a>
                </div>

                <div class="pt-2">
                    <button type="submit" class="w-full h-touch-target bg-primary text-on-primary font-label-md text-label-md rounded-full shadow-lg hover:opacity-90 active:scale-95 transition-all flex items-center justify-center gap-2">
                        Sign In
                        <span class="material-symbols-outlined text-[20px]">login</span>
                    </button>
                </div>
            </form>

            <div class="text-center mt-8">
                <p class="font-body-md text-body-md text-on-surface-variant">New to Two-Way? <a href="#signup" class="text-primary font-semibold hover:underline">Create Account</a></p>
            </div>
        </div>
    `;

    view.querySelector('#login-form').onsubmit = async (e) => {
        e.preventDefault();
        const email = view.querySelector('#login-email').value.trim();
        const password = view.querySelector('#login-password').value;

        try {
            const res = await apiCall('/api/auth/login', 'POST', { email, password });
            AppState.saveSession(res.token, res.user);
            showToast('Welcome back!', 'lock_open');
            window.location.hash = '#home';
        } catch {}
    };

    return view;
});

// Forgot Password
let forgotEmailTemp = '';
Router.register('#forgot', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up flex flex-col justify-center min-h-full px-container-padding py-10 relative z-10';
    view.innerHTML = `
        <div class="w-full max-w-sm mx-auto">
            <div class="text-center mb-8">
                <div class="inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary-fixed mb-4 custom-shadow">
                    <span class="material-symbols-outlined text-primary text-2xl">key</span>
                </div>
                <h1 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface mb-2 font-semibold">Reset Password</h1>
                <p class="font-body-md text-body-md text-on-surface-variant max-w-xs mx-auto">Enter your email and we'll send you recovery steps.</p>
            </div>

            <form id="forgot-form" class="space-y-4">
                <input type="email" id="forgot-email" required placeholder="Email Address" class="w-full h-11 px-5 rounded-2xl bg-surface-container-lowest dark:bg-[#202222] border-none font-body-md text-body-md text-on-surface custom-shadow dark:text-white">
                
                <button type="submit" class="w-full h-touch-target bg-primary text-on-primary font-label-md text-label-md rounded-full shadow-lg hover:opacity-90 active:scale-95 transition-all flex items-center justify-center">
                    Send Reset Instructions
                </button>
            </form>
            <div class="text-center mt-8">
                <p><a href="#login" class="text-primary font-semibold hover:underline">Back to Sign In</a></p>
            </div>
        </div>
    `;

    view.querySelector('#forgot-form').onsubmit = async (e) => {
        e.preventDefault();
        const email = view.querySelector('#forgot-email').value.trim();
        try {
            const res = await apiCall('/api/auth/forgot-password', 'POST', { email });
            forgotEmailTemp = email;
            showModal('Password Reset Code', `
                <p>We've sent a recovery reset code to <strong>${email}</strong>.</p>
                <p class="text-[12px] mt-2">Please check your email and enter the code on the next screen.</p>
            `, () => {
                window.location.hash = '#reset-password';
            });
        } catch {}
    };

    return view;
});

// Reset Password Page
Router.register('#reset-password', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up flex flex-col justify-center min-h-full px-container-padding py-10 relative z-10';
    view.innerHTML = `
        <div class="w-full max-w-sm mx-auto">
            <h1 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface mb-2 font-semibold">New Password</h1>
            <p class="font-body-md text-[13px] text-on-surface-variant mb-6">Enter the reset code sent to ${forgotEmailTemp} and choose a new password.</p>

            <form id="reset-form" class="space-y-4">
                <input type="text" id="reset-code" required placeholder="6-digit reset code" class="w-full h-11 px-5 rounded-2xl bg-surface-container-lowest dark:bg-[#202222] border-none font-body-md text-on-surface custom-shadow dark:text-white">
                <input type="password" id="reset-password-input" required placeholder="New Password" class="w-full h-11 px-5 rounded-2xl bg-surface-container-lowest dark:bg-[#202222] border-none font-body-md text-on-surface custom-shadow dark:text-white">
                <button type="submit" class="w-full h-touch-target bg-primary text-on-primary font-label-md text-label-md rounded-full shadow hover:opacity-90 active:scale-95 transition-all">Reset Password</button>
            </form>
        </div>
    `;

    view.querySelector('#reset-form').onsubmit = async (e) => {
        e.preventDefault();
        const code = view.querySelector('#reset-code').value.trim();
        const newPassword = view.querySelector('#reset-password-input').value;
        try {
            await apiCall('/api/auth/reset-password', 'POST', { email: forgotEmailTemp, code, newPassword });
            showToast('Password updated. Log in again.', 'lock');
            window.location.hash = '#login';
        } catch {}
    };

    return view;
});

// Home Dashboard
Router.register('#home', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up px-container-padding py-6 space-y-6 relative z-10';

    const user = AppState.currentUser || { name: 'Alex', role: 'teen', id: 'TW-8H4K2P91', subscription: 'free' };
    const roleLabel = user.role.charAt(0).toUpperCase() + user.role.slice(1);
    
    view.innerHTML = `
        <!-- Home Header -->
        <div class="flex items-center justify-between">
            <div class="flex items-center gap-3">
                <div class="w-11 h-11 rounded-full overflow-hidden bg-primary-container flex items-center justify-center status-pulse-ring border-2 border-white dark:border-[#1a1c1c]">
                    <span class="material-symbols-outlined text-primary font-semibold">${user.role === 'teen' ? 'face' : 'supervisor_account'}</span>
                </div>
                <div>
                    <div class="flex items-center gap-1.5">
                        <h4 class="font-headline-md text-[17px] text-on-surface font-semibold leading-tight">Hey, ${user.name}</h4>
                        <span class="px-2 py-0.5 rounded-full text-[10px] bg-secondary-container text-on-secondary-container font-semibold tracking-wider font-label-md uppercase">${roleLabel}</span>
                    </div>
                    <p class="text-[12px] text-on-surface-variant leading-none font-body-md">Streak: 3 Days 🔥</p>
                </div>
            </div>
            
            <a href="#notifications" class="relative w-10 h-10 rounded-full bg-surface-container-lowest dark:bg-[#202222] flex items-center justify-center custom-shadow hover:scale-105 active:scale-95 transition-all">
                <span class="material-symbols-outlined text-outline">notifications</span>
                <span class="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-error"></span>
            </a>
        </div>

        <!-- Emotion Slider / Daily Check-in -->
        <div class="bg-surface-container-lowest dark:bg-[#1e2020] p-5 rounded-3xl custom-shadow border border-[#eeeeee]/50 dark:border-white/5">
            <h4 class="font-headline-md text-[15px] font-semibold text-on-surface mb-1 flex items-center gap-1.5">
                <span class="material-symbols-outlined text-[18px] text-secondary">insights</span>
                Daily Mood Check-in
            </h4>
            <p class="font-body-md text-[12px] text-on-surface-variant mb-4">How calm or tense are you feeling right now?</p>
            <div class="space-y-2">
                <input type="range" min="1" max="100" value="50" class="mood-slider w-full h-8 outline-none appearance-none bg-transparent">
                <div class="flex items-center justify-between text-[11px] font-label-md text-outline-variant font-medium">
                    <span>Calm 🌸</span>
                    <span>Neutral 🧘</span>
                    <span>Tense ⚡</span>
                </div>
            </div>
        </div>

        <!-- Quick Actions Grid -->
        <div class="space-y-3">
            <h4 class="font-label-md text-label-md text-primary dark:text-[#bac9d3] font-semibold uppercase tracking-wider px-1">AI Dialog Tools</h4>
            
            <div class="grid grid-cols-2 gap-4">
                <!-- Action 1: Emotion Translator -->
                <button onclick="window.location.hash='#translator'" class="flex flex-col items-start p-4 rounded-3xl bg-surface-container-lowest dark:bg-[#1e2020] custom-shadow hover:scale-[1.02] transition-transform text-left border border-[#eeeeee]/50 dark:border-white/5">
                    <div class="w-10 h-10 rounded-full bg-secondary-container flex items-center justify-center mb-3">
                        <span class="material-symbols-outlined text-on-secondary-container">translate</span>
                    </div>
                    <span class="font-headline-md text-[15px] font-semibold text-on-surface mb-0.5">Emotion Translator</span>
                    <span class="font-body-md text-[11px] text-on-surface-variant leading-snug">Rewrite emotional texts into calm, safe ones.</span>
                </button>

                <!-- Action 2: AI Coach Chat -->
                <button onclick="window.location.hash='#coach'" class="flex flex-col items-start p-4 rounded-3xl bg-surface-container-lowest dark:bg-[#1e2020] custom-shadow hover:scale-[1.02] transition-transform text-left border border-[#eeeeee]/50 dark:border-white/5">
                    <div class="w-10 h-10 rounded-full bg-primary-container flex items-center justify-center mb-3">
                        <span class="material-symbols-outlined text-on-primary-container">psychology</span>
                    </div>
                    <span class="font-headline-md text-[15px] font-semibold text-on-surface mb-0.5">AI Dialog Coach</span>
                    <span class="font-body-md text-[11px] text-on-surface-variant leading-snug">Ask the AI Coach for specific advice.</span>
                </button>

                <!-- Action 3: Practice Space -->
                <button onclick="window.location.hash='#practice'" class="flex flex-col items-start p-4 rounded-3xl bg-surface-container-lowest dark:bg-[#1e2020] custom-shadow hover:scale-[1.02] transition-transform text-left border border-[#eeeeee]/50 dark:border-white/5">
                    <div class="w-10 h-10 rounded-full bg-tertiary-container flex items-center justify-center mb-3">
                        <span class="material-symbols-outlined text-on-tertiary-container">forum</span>
                    </div>
                    <span class="font-headline-md text-[15px] font-semibold text-on-surface mb-0.5">Practice Space</span>
                    <span class="font-body-md text-[11px] text-on-surface-variant leading-snug">Practice chat simulation in real scenarios.</span>
                </button>

                <!-- Action 4: Feedback Analyzer -->
                <button onclick="window.location.hash='#feedback'" class="flex flex-col items-start p-4 rounded-3xl bg-surface-container-lowest dark:bg-[#1e2020] custom-shadow hover:scale-[1.02] transition-transform text-left border border-[#eeeeee]/50 dark:border-white/5">
                    <div class="w-10 h-10 rounded-full bg-[#fbe9e7] flex items-center justify-center mb-3">
                        <span class="material-symbols-outlined text-[#d84315]">analytics</span>
                    </div>
                    <span class="font-headline-md text-[15px] font-semibold text-on-surface mb-0.5">Dialogue Review</span>
                    <span class="font-body-md text-[11px] text-on-surface-variant leading-snug">Paste conversations to get safe feedback.</span>
                </button>
            </div>
        </div>

        <!-- Quick Access: Parent Perspective View -->
        <button onclick="window.location.hash='#parent-view'" class="w-full flex items-center justify-between p-4 rounded-3xl bg-gradient-to-r from-primary-container to-secondary-container dark:from-[#263138] dark:to-[#312638] text-left custom-shadow border border-[#eeeeee]/30 dark:border-white/5 hover:scale-[1.01] transition-transform">
            <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-full bg-white/40 dark:bg-black/20 flex items-center justify-center">
                    <span class="material-symbols-outlined text-primary dark:text-[#bac9d3] text-[20px]">visibility</span>
                </div>
                <div>
                    <span class="font-headline-md text-[14px] font-semibold text-on-surface dark:text-white block">Parent/Teen Perspective View</span>
                    <span class="font-body-md text-[11px] text-on-surface-variant dark:text-white/70">Understand what they are thinking beneath the words.</span>
                </div>
            </div>
            <span class="material-symbols-outlined text-outline">chevron_right</span>
        </button>

        <!-- P2P Connections Banner -->
        <button onclick="window.location.hash='#connections'" class="w-full flex items-center justify-between p-4 rounded-3xl bg-surface-container-lowest dark:bg-[#1e2020] text-left custom-shadow border border-[#eeeeee]/50 dark:border-white/5 hover:scale-[1.01] transition-transform">
            <div class="flex items-center gap-3">
                <div class="w-9 h-9 rounded-full bg-tertiary-container flex items-center justify-center text-on-tertiary-container">
                    <span class="material-symbols-outlined text-[20px]">link</span>
                </div>
                <div>
                    <span class="font-headline-md text-[14px] font-semibold text-on-surface block">Family & Peer Connection</span>
                    <span class="font-body-md text-[11px] text-on-surface-variant">Link with a parent/teen to share dialogue goals.</span>
                </div>
            </div>
            <span class="material-symbols-outlined text-outline">chevron_right</span>
        </button>
    `;

    return view;
});

// AI Coach Chat Screen
Router.register('#coach', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up flex flex-col h-full relative z-10';

    let selectedPersonality = AppState.currentUser?.coachSettings?.personality || 'Gentle Coach';
    let coachCustomName = AppState.currentUser?.coachSettings?.name || 'Coach Serene';
    let messages = [];

    const availablePersonalities = [
        'Friendly Friend', 'Big Sister', 'Big Brother', 'Teacher', 
        'Calm Parent', 'Gentle Coach', 'Motivational Coach', 
        'Funny', 'Straightforward', 'Calm Listener'
    ];

    function showConfigUI() {
        const isFree = AppState.currentUser?.subscription === 'free';

        view.innerHTML = `
            <div class="px-container-padding py-6 space-y-6 flex flex-col justify-center min-h-full">
                <div class="flex items-center gap-2.5">
                    <button onclick="window.location.hash='#home'" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container active:scale-95 transition-all">
                        <span class="material-symbols-outlined">arrow_back</span>
                    </button>
                    <h2 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface font-semibold">Customize Coach</h2>
                </div>

                <div class="space-y-4 bg-white/70 dark:bg-[#1a1c1c]/70 p-5 rounded-3xl custom-shadow border border-[#eeeeee]/50 dark:border-white/5">
                    <div>
                        <label class="font-label-md text-label-md text-primary dark:text-[#bac9d3] block mb-1.5 px-1 font-semibold">Coach Custom Name</label>
                        <input type="text" id="coach-name-input" value="${coachCustomName}" placeholder="e.g. Coach Serene" class="w-full h-11 px-4 rounded-xl bg-surface-container dark:bg-[#202222] border-none font-body-md text-on-surface dark:text-white">
                    </div>

                    <div>
                        <label class="font-label-md text-label-md text-primary dark:text-[#bac9d3] block mb-1.5 px-1 font-semibold">Personality Style</label>
                        <select id="coach-personality-select" class="w-full h-11 px-4 rounded-xl bg-surface-container dark:bg-[#202222] border-none font-body-md text-on-surface">
                            ${availablePersonalities.map(p => {
                                const locked = isFree && p !== 'Gentle Coach';
                                return `<option value="${p}" ${p === selectedPersonality ? 'selected' : ''} ${locked ? 'disabled' : ''}>${p} ${locked ? '🔒 (Premium)' : ''}</option>`;
                            }).join('')}
                        </select>
                        ${isFree ? `<p class="text-[10px] text-error font-body-md mt-1 px-1">Free tier is limited to "Gentle Coach". Upgrade to unlock all personalities.</p>` : ''}
                    </div>

                    <button id="save-coach-config-btn" class="w-full h-touch-target bg-primary text-on-primary font-label-md text-label-md rounded-full shadow hover:opacity-90 active:scale-95 transition-all flex items-center justify-center">
                        Save and Enter Chat
                    </button>
                </div>
            </div>
        `;

        view.querySelector('#save-coach-config-btn').onclick = async () => {
            const name = view.querySelector('#coach-name-input').value.trim() || 'Coach Serene';
            const personality = view.querySelector('#coach-personality-select').value;
            
            try {
                // Update profile on backend database
                const res = await apiCall('/api/profile/update', 'POST', {
                    coachSettings: { name, personality }
                });
                AppState.updateCachedUser(res.user);
                
                coachCustomName = name;
                selectedPersonality = personality;
                
                // Switch to active chat screen
                showChatUI();
            } catch {}
        };
    }

    function showChatUI() {
        const systemInstruction = `
            You are the Two-Way AI Dialog Coach. Your custom name is "${coachCustomName}" and your personality/coaching style is "${selectedPersonality}".
            Always align your tone to match this personality.
            - Friendly Friend: warm, casual, extremely supportive and colloquial.
            - Big Sister / Big Brother: caring, older-sibling style, protective, slightly opinionated but helpful.
            - Teacher: academic, structured, guiding, educational.
            - Calm Parent: gentle, reassuring, parental, loving.
            - Gentle Coach: highly empathetic, soft tone, slow paced.
            - Motivational Coach: energetic, high positive reinforcement, action oriented.
            - Funny: witty, humorous, adds light jokes to diffuse tension.
            - Straightforward: direct, no fluff, actionable.
            - Calm Listener: silent listener, reflections, asks open-ended clarification questions.
            Always help the user communicate cleanly with family. Use "I statements" and help build respectful boundaries. Keep replies structured and concise.
        `;

        messages = [
            { role: 'model', text: `Hello! I am ${coachCustomName}, playing the role of your ${selectedPersonality}. How can I assist you with your family communication concerns today?` }
        ];

        view.innerHTML = `
            <!-- Header -->
            <div class="flex items-center justify-between px-container-padding py-3 bg-white/50 dark:bg-[#1a1c1c]/50 border-b border-[#eeeeee]/50 dark:border-white/5 backdrop-blur-md sticky top-0 z-10">
                <div class="flex items-center gap-2.5">
                    <button id="coach-back-to-config" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container active:scale-95 transition-all">
                        <span class="material-symbols-outlined">arrow_back</span>
                    </button>
                    <div>
                        <h3 class="font-headline-md text-[16px] font-semibold text-on-surface leading-tight">${coachCustomName}</h3>
                        <span class="text-[9px] text-secondary font-semibold uppercase tracking-wider font-label-md">${selectedPersonality}</span>
                    </div>
                </div>
                
                <button id="clear-coach-btn" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container active:scale-95 transition-all text-outline">
                    <span class="material-symbols-outlined text-[20px]">delete_sweep</span>
                </button>
            </div>

            <!-- Chat Area -->
            <div id="coach-chat-box" class="flex-grow overflow-y-auto px-container-padding py-4 space-y-4 min-h-[400px]">
                <!-- Dynamic Messages -->
            </div>

            <!-- Input Area -->
            <div class="p-3 bg-white/50 dark:bg-[#1a1c1c]/50 border-t border-[#eeeeee]/50 dark:border-white/5 backdrop-blur-md">
                <form id="coach-form" class="flex items-center gap-2">
                    <button type="button" id="coach-mic-btn" class="w-11 h-11 rounded-full bg-surface-container text-outline flex items-center justify-center hover:bg-surface-container-high transition-all">
                        <span class="material-symbols-outlined">mic</span>
                    </button>
                    <input type="text" id="coach-text-input" required placeholder="Talk to Nova..." class="flex-grow h-11 px-4 rounded-full bg-surface-container-lowest dark:bg-[#202222] border-none font-body-md text-body-md text-on-surface custom-shadow placeholder:text-outline-variant dark:text-white">
                    <button type="submit" class="w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-md hover:opacity-90 active:scale-95 transition-all">
                        <span class="material-symbols-outlined">send</span>
                    </button>
                </form>
            </div>
        `;

        const chatBox = view.querySelector('#coach-chat-box');
        const form = view.querySelector('#coach-form');
        const input = view.querySelector('#coach-text-input');
        const micBtn = view.querySelector('#coach-mic-btn');

        const voice = new VoiceInput(
            (text) => {
                input.value += (input.value ? ' ' : '') + text;
                micBtn.classList.remove('bg-red-500/20', 'text-red-500', 'animate-pulse');
                micBtn.classList.add('bg-surface-container', 'text-outline');
            },
            () => {
                showToast('Microphone error or permission denied.', 'error');
                micBtn.classList.remove('bg-red-500/20', 'text-red-500', 'animate-pulse');
                micBtn.classList.add('bg-surface-container', 'text-outline');
            },
            () => {
                micBtn.classList.remove('bg-surface-container', 'text-outline');
                micBtn.classList.add('bg-red-500/20', 'text-red-500', 'animate-pulse');
                showToast('Listening...', 'mic');
            },
            () => {
                micBtn.classList.remove('bg-red-500/20', 'text-red-500', 'animate-pulse');
                micBtn.classList.add('bg-surface-container', 'text-outline');
            }
        );

        if (!voice.isSupported()) {
            micBtn.style.display = 'none';
        } else {
            micBtn.onclick = () => voice.toggle();
        }

        function renderMessages() {
            chatBox.innerHTML = '';
            messages.forEach((msg, idx) => {
                const isUser = msg.role === 'user';
                const msgDiv = document.createElement('div');
                msgDiv.className = `flex ${isUser ? 'justify-end' : 'justify-start'} fade-in-up`;
                msgDiv.innerHTML = `
                    <div class="max-w-[85%] rounded-2xl px-4 py-3 custom-shadow relative group ${
                        isUser 
                            ? 'bg-primary text-on-primary rounded-tr-none' 
                            : 'bg-surface-container-lowest dark:bg-[#202222] text-on-surface rounded-tl-none border border-[#eeeeee]/30 dark:border-white/5'
                    }">
                        <p class="font-body-md text-[14px] leading-relaxed whitespace-pre-line">${msg.text}</p>
                        <div class="flex items-center justify-between mt-1 text-[9px] opacity-60 font-label-md">
                            <span>${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            <div class="hidden group-hover:flex items-center gap-1.5 ml-3">
                                <button onclick="navigator.clipboard.writeText('${msg.text.replace(/'/g, "\\'")}'); showToast('Copied text', 'content_copy')" class="hover:text-primary active:scale-90 transition-transform">
                                    <span class="material-symbols-outlined text-[12px]">content_copy</span>
                                </button>
                                ${!isUser && idx === messages.length - 1 ? `
                                    <button id="coach-retry-btn" class="hover:text-primary active:scale-90 transition-transform">
                                        <span class="material-symbols-outlined text-[12px]">replay</span>
                                    </button>
                                ` : ''}
                            </div>
                        </div>
                    </div>
                `;
                chatBox.appendChild(msgDiv);

                if (!isUser && idx === messages.length - 1) {
                    const retry = msgDiv.querySelector('#coach-retry-btn');
                    if (retry) {
                        retry.onclick = () => retryLastReply();
                    }
                }
            });
            chatBox.scrollTop = chatBox.scrollHeight;
        }

        async function sendMessage(text) {
            messages.push({ role: 'user', text });
            renderMessages();
            input.value = '';

            const typing = document.createElement('div');
            typing.className = 'flex justify-start';
            typing.id = 'coach-typing';
            typing.innerHTML = `
                <div class="bg-surface-container-lowest dark:bg-[#202222] rounded-2xl rounded-tl-none px-4 py-3 border border-[#eeeeee]/30 dark:border-white/5 custom-shadow typing-dots flex items-center gap-1">
                    <span></span><span></span><span></span>
                </div>
            `;
            chatBox.appendChild(typing);
            chatBox.scrollTop = chatBox.scrollHeight;

            try {
                const payload = messages.map(m => ({
                    role: m.role,
                    parts: [{ text: m.text }]
                }));
                const reply = await callGemini(payload, systemInstruction);

                const ind = chatBox.querySelector('#coach-typing');
                if (ind) ind.remove();

                messages.push({ role: 'model', text: reply });
                renderMessages();

                // Save dynamic dialog history in backend database
                await apiCall('/api/history/save', 'POST', {
                    id: 'coach-' + Date.now(),
                    type: 'coach',
                    timestamp: Date.now(),
                    topic: `Coach: ${coachCustomName} (${selectedPersonality})`,
                    messages: [...messages]
                });

            } catch (err) {
                const ind = chatBox.querySelector('#coach-typing');
                if (ind) ind.remove();
                
                // Show error message with retry option
                const errDiv = document.createElement('div');
                errDiv.className = 'flex justify-start fade-in-up';
                errDiv.innerHTML = `
                    <div class="max-w-[85%] rounded-2xl px-4 py-3 bg-error-container text-on-error-container rounded-tl-none border border-error/20 flex flex-col gap-2">
                        <p class="font-body-md text-[13px] leading-relaxed">Response generation failed. Check your connectivity.</p>
                        <button id="coach-retry-error-btn" class="h-8 px-4 rounded-full bg-error text-white font-label-md text-[11px] self-end flex items-center gap-1 active:scale-95 transition-transform">
                            <span class="material-symbols-outlined text-[14px]">replay</span> Retry
                        </button>
                    </div>
                `;
                chatBox.appendChild(errDiv);
                chatBox.scrollTop = chatBox.scrollHeight;

                errDiv.querySelector('#coach-retry-error-btn').onclick = () => {
                    errDiv.remove();
                    sendMessage(text);
                };
            }
        }

        async function retryLastReply() {
            if (messages.length < 2) return;
            if (messages[messages.length - 1].role === 'model') {
                messages.pop();
                const last = messages.pop().text;
                sendMessage(last);
            }
        }

        form.onsubmit = (e) => {
            e.preventDefault();
            const text = input.value.trim();
            if (text) sendMessage(text);
        };

        view.querySelector('#coach-back-to-config').onclick = () => {
            showConfigUI();
        };

        view.querySelector('#clear-coach-btn').onclick = () => {
            showModal('Reset coach conversation?', 'This will wipe the current chat logs.', () => {
                messages = [];
                showChatUI();
            });
        };

        setTimeout(renderMessages, 100);
    }

    // Initialize with config selector first
    setTimeout(showConfigUI, 100);

    return view;
});

// Emotion Translator Screen
Router.register('#translator', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up px-container-padding py-6 space-y-6 relative z-10';

    const systemInstruction = `
        You are the Two-Way Emotion Translator. Your job is to take raw, emotional, defensive, angry, or confrontational messages and rewrite them.
        The rewrite must be:
        1. Extremely respectful, calm, and neutral.
        2. Framed using "I feel" statements instead of accusatory remarks.
        3. Focused on constructive solutions rather than past mistakes.
        Output ONLY the translated respectful response message. Do not include introductory notes or wrappers.
    `;

    view.innerHTML = `
        <div class="flex items-center gap-2.5">
            <button onclick="window.location.hash='#home'" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container active:scale-95 transition-all">
                <span class="material-symbols-outlined">arrow_back</span>
            </button>
            <h2 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface font-semibold">Emotion Translator</h2>
        </div>

        <div class="space-y-4">
            <div class="bg-surface-container-lowest dark:bg-[#1e2020] p-4 rounded-3xl custom-shadow border border-[#eeeeee]/50 dark:border-white/5">
                <label class="font-label-md text-label-md text-primary dark:text-[#bac9d3] font-semibold block mb-2 px-1">Raw message (Be real, be raw)</label>
                
                <!-- Voice recording overlay and wave status bar -->
                <div class="relative">
                    <textarea id="raw-message-input" rows="4" placeholder="Type how you honestly feel right now... or tap the mic below to speak." class="w-full rounded-2xl bg-surface-container-low dark:bg-[#2a2c2c] border-none font-body-md text-body-md text-on-surface placeholder:text-outline-variant p-4 resize-none dark:text-white"></textarea>
                    
                    <div id="mic-status-bar" class="hidden absolute inset-0 bg-white/95 dark:bg-[#1a1c1c]/95 rounded-2xl flex flex-col items-center justify-center gap-3 z-10 transition-opacity">
                        <div class="audio-wave-container">
                            <span class="audio-wave-bar"></span>
                            <span class="audio-wave-bar"></span>
                            <span class="audio-wave-bar"></span>
                            <span class="audio-wave-bar"></span>
                            <span class="audio-wave-bar"></span>
                        </div>
                        <span class="font-label-md text-label-md text-error font-semibold uppercase tracking-widest animate-pulse">Recording Speech...</span>
                        <span class="text-[11px] text-outline font-body-md">Speak clearly. Tap microphone again to finish.</span>
                    </div>
                </div>
                
                <div class="mt-3 flex justify-between items-center">
                    <button id="mic-record-btn" class="w-10 h-10 rounded-full bg-surface-container-low dark:bg-white/10 text-outline flex items-center justify-center hover:scale-105 active:scale-95 transition-all" title="Speech to text">
                        <span class="material-symbols-outlined" id="mic-icon-symbol">mic</span>
                    </button>
                    
                    <button id="translate-btn" class="h-10 px-5 bg-primary text-on-primary font-label-md text-label-md rounded-full shadow hover:opacity-90 active:scale-95 transition-all flex items-center gap-1.5 shrink-0">
                        Translate Tone
                        <span class="material-symbols-outlined text-[16px]">translate</span>
                    </button>
                </div>
            </div>

            <!-- Loader -->
            <div id="translator-loader" class="hidden flex flex-col items-center py-8 gap-3">
                <div class="typing-dots flex gap-1 justify-center">
                    <span></span><span></span><span></span>
                </div>
                <span class="font-label-md text-label-md text-outline tracking-wider uppercase">Refining emotions...</span>
            </div>

            <!-- Error Banner -->
            <div id="translator-error-banner" class="hidden p-4 rounded-3xl bg-error-container text-on-error-container border border-error/20 flex flex-col gap-2">
                <p class="font-body-md text-[13px]">Tone translation request failed. Please check backend connection.</p>
                <button id="translator-retry-btn" class="h-9 px-4 rounded-full bg-error text-white font-label-md text-[11px] self-end active:scale-95 transition-all">Retry</button>
            </div>

            <!-- Translation Result -->
            <div id="translator-result" class="hidden bg-surface-container-lowest dark:bg-[#1e2020] p-5 rounded-3xl custom-shadow border border-tertiary/20 dark:border-tertiary/10 relative overflow-hidden">
                <div class="absolute top-0 left-0 bottom-0 w-1.5 bg-tertiary"></div>
                <div class="flex items-center justify-between mb-3 pl-1">
                    <div class="flex items-center gap-1.5">
                        <span class="material-symbols-outlined text-tertiary">verified</span>
                        <span class="font-label-md text-label-md text-tertiary font-semibold uppercase tracking-wider">Respectful Draft</span>
                    </div>
                    <button id="copy-translated-btn" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container transition-all text-outline" title="Copy to clipboard">
                        <span class="material-symbols-outlined text-[18px]">content_copy</span>
                    </button>
                </div>
                <p id="translated-text" class="font-body-lg text-body-lg text-on-surface leading-relaxed pl-1 italic dark:text-white"></p>
                
                <div class="mt-4 pt-4 border-t border-[#eeeeee]/50 dark:border-white/5 flex gap-2 justify-end">
                    <button onclick="window.location.hash='#home'" class="h-9 px-4 rounded-full font-label-md text-[12px] bg-surface-container text-on-surface hover:opacity-95 active:scale-95 transition-all">Done</button>
                </div>
            </div>
        </div>
    `;

    const input = view.querySelector('#raw-message-input');
    const translateBtn = view.querySelector('#translate-btn');
    const loader = view.querySelector('#translator-loader');
    const errBanner = view.querySelector('#translator-error-banner');
    const resultCard = view.querySelector('#translator-result');
    const resultText = view.querySelector('#translated-text');
    const copyBtn = view.querySelector('#copy-translated-btn');
    const micBtn = view.querySelector('#mic-record-btn');
    const micStatus = view.querySelector('#mic-status-bar');
    const micIcon = view.querySelector('#mic-icon-symbol');

    const voice = new VoiceInput(
        (text) => {
            input.value += (input.value ? ' ' : '') + text;
            finishRecording();
        },
        (error) => {
            showToast('Microphone error.', 'error');
            finishRecording();
        },
        () => {
            micBtn.classList.add('recording-pulse', 'bg-error-container', 'text-error');
            micIcon.textContent = 'stop';
            micStatus.classList.remove('hidden');
        },
        () => {
            finishRecording();
        }
    );

    if (!voice.isSupported()) {
        micBtn.style.display = 'none';
    } else {
        micBtn.onclick = () => voice.toggle();
    }

    function finishRecording() {
        micBtn.classList.remove('recording-pulse', 'bg-error-container', 'text-error');
        micIcon.textContent = 'mic';
        micStatus.classList.add('hidden');
    }

    async function handleTranslation() {
        const rawText = input.value.trim();
        if (!rawText) {
            showToast('Please type or record a raw message first.', 'warning');
            return;
        }

        translateBtn.disabled = true;
        resultCard.classList.add('hidden');
        errBanner.classList.add('hidden');
        loader.classList.remove('hidden');

        try {
            const contents = [{ role: 'user', parts: [{ text: rawText }] }];
            const translated = await callGemini(contents, systemInstruction);
            
            loader.classList.add('hidden');
            resultText.textContent = translated.replace(/"/g, '');
            resultCard.classList.remove('hidden');

            // Save translated dialogue in DB
            await apiCall('/api/history/save', 'POST', {
                id: 'trans-' + Date.now(),
                type: 'translation',
                timestamp: Date.now(),
                topic: 'Emotion Translation',
                original: rawText,
                translated: translated
            });

        } catch (error) {
            loader.classList.add('hidden');
            errBanner.classList.remove('hidden');
        } finally {
            translateBtn.disabled = false;
        }
    }

    translateBtn.onclick = handleTranslation;
    view.querySelector('#translator-retry-btn').onclick = handleTranslation;

    copyBtn.onclick = () => {
        const text = resultText.textContent;
        navigator.clipboard.writeText(text).then(() => {
            showToast('Copied translated draft!', 'done');
        });
    };

    return view;
});

// Practice Space Screen
Router.register('#practice', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up px-container-padding py-6 space-y-6 relative z-10';

    function showProfileQuestionnaire() {
        view.innerHTML = `
            <div class="flex items-center gap-2.5">
                <button onclick="window.location.hash='#home'" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container active:scale-95 transition-all">
                    <span class="material-symbols-outlined">arrow_back</span>
                </button>
                <h2 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface font-semibold">Sim Persona Setup</h2>
            </div>

            <p class="font-body-md text-[13px] text-on-surface-variant leading-relaxed">
                Before starting your dialogue practice simulation, personalize the AI character behavior profile to match your real family scenario:
            </p>

            <form id="persona-setup-form" class="space-y-4 bg-white/70 dark:bg-[#1a1c1c]/70 p-5 rounded-3xl custom-shadow border border-[#eeeeee]/50 dark:border-white/5">
                <div>
                    <label class="font-label-md text-label-md text-primary dark:text-[#bac9d3] block mb-1 font-semibold">Who are you practicing talking to?</label>
                    <select id="persona-relationship" class="w-full h-10 px-3 rounded-xl bg-surface-container dark:bg-[#202222] border-none font-body-md text-on-surface">
                        <option value="Mother">Mother</option>
                        <option value="Father">Father</option>
                        <option value="Guardian">Guardian</option>
                        <option value="Sibling">Sibling</option>
                        <option value="Other">Other</option>
                    </select>
                </div>

                <div>
                    <label class="font-label-md text-label-md text-primary dark:text-[#bac9d3] block mb-1 font-semibold">How would you describe their personality?</label>
                    <div class="grid grid-cols-3 gap-2">
                        <label class="flex items-center gap-1.5 p-2 bg-surface-container dark:bg-[#202222] rounded-lg font-body-md text-[12px] cursor-pointer">
                            <input type="checkbox" value="Strict" class="persona-tag rounded text-primary"> Strict
                        </label>
                        <label class="flex items-center gap-1.5 p-2 bg-surface-container dark:bg-[#202222] rounded-lg font-body-md text-[12px] cursor-pointer">
                            <input type="checkbox" value="Calm" class="persona-tag rounded text-primary"> Calm
                        </label>
                        <label class="flex items-center gap-1.5 p-2 bg-surface-container dark:bg-[#202222] rounded-lg font-body-md text-[12px] cursor-pointer">
                            <input type="checkbox" value="Emotional" class="persona-tag rounded text-primary"> Emotional
                        </label>
                        <label class="flex items-center gap-1.5 p-2 bg-surface-container dark:bg-[#202222] rounded-lg font-body-md text-[12px] cursor-pointer">
                            <input type="checkbox" value="Quiet" class="persona-tag rounded text-primary"> Quiet
                        </label>
                        <label class="flex items-center gap-1.5 p-2 bg-surface-container dark:bg-[#202222] rounded-lg font-body-md text-[12px] cursor-pointer">
                            <input type="checkbox" value="Supportive" class="persona-tag rounded text-primary"> Supportive
                        </label>
                    </div>
                </div>

                <div>
                    <label class="font-label-md text-label-md text-primary dark:text-[#bac9d3] block mb-1 font-semibold">How do they react during disagreements?</label>
                    <input type="text" id="persona-reaction" placeholder="e.g. they get defensive, yell, shut down, or listen" class="w-full h-10 px-3 rounded-xl bg-surface-container dark:bg-[#202222] border-none font-body-md text-on-surface dark:text-white" required>
                </div>

                <div>
                    <label class="font-label-md text-label-md text-primary dark:text-[#bac9d3] block mb-1 font-semibold">What usually causes conflict?</label>
                    <input type="text" id="persona-cause" placeholder="e.g. curfew, test grades, house chores" class="w-full h-10 px-3 rounded-xl bg-surface-container dark:bg-[#202222] border-none font-body-md text-on-surface dark:text-white" required>
                </div>

                <div>
                    <label class="font-label-md text-label-md text-primary dark:text-[#bac9d3] block mb-1 font-semibold">What outcome are you hoping for?</label>
                    <input type="text" id="persona-outcome" placeholder="e.g. compromise, permission, just to be heard" class="w-full h-10 px-3 rounded-xl bg-surface-container dark:bg-[#202222] border-none font-body-md text-on-surface dark:text-white" required>
                </div>

                <button type="submit" class="w-full h-touch-target bg-primary text-on-primary font-label-md text-label-md rounded-full shadow hover:opacity-90 active:scale-95 transition-all">
                    Generate Custom Practice Sim
                </button>
            </form>
        `;

        view.querySelector('#persona-setup-form').onsubmit = async (e) => {
            e.preventDefault();
            const relationship = view.querySelector('#persona-relationship').value;
            const conflictReaction = view.querySelector('#persona-reaction').value.trim();
            const conflictCause = view.querySelector('#persona-cause').value.trim();
            const targetOutcome = view.querySelector('#persona-outcome').value.trim();

            const personalityTags = [];
            view.querySelectorAll('.persona-tag:checked').forEach(c => {
                personalityTags.push(c.value);
            });

            const parentProfile = { relationship, personalityTags, conflictReaction, conflictCause, targetOutcome };

            try {
                // Update parent profile on server
                const res = await apiCall('/api/profile/update', 'POST', { parentProfile });
                AppState.updateCachedUser(res.user);

                // Run Practice simulation
                startPracticeSimulation(parentProfile);
            } catch {}
        };
    }

    function startPracticeSimulation(profile) {
        const userRole = AppState.currentUser?.role || 'teen';
        const targetLabel = profile.relationship;

        const systemInst = `
            You are simulating a mock ${targetLabel} dialog partner.
            The user (${userRole}) is practicing a dialogue with you.
            Your profile details:
            - Personality keywords: ${profile.personalityTags.join(', ')}
            - Conflict trigger: ${profile.conflictCause}
            - Reaction style: ${profile.conflictReaction}
            - Hoped outcome: ${profile.targetOutcome}
            Act exactly like this person. If strict/defensive, raise obstacles, challenge statements, or express worry.
            If the user behaves respectfully and communicates calmly using "I feel" statements, slowly compromise. Keep responses brief.
        `;

        AppState.currentChatSession = {
            id: 'practice-' + Date.now(),
            type: 'practice',
            timestamp: Date.now(),
            topic: `Practice: ${targetLabel} (${profile.conflictCause})`,
            systemInstruction: systemInst,
            messages: [
                { role: 'model', text: `Hi, let's talk. You wanted to discuss ${profile.conflictCause}. What is it?` }
            ]
        };

        renderPracticeSimulationUI();
    }

    function renderPracticeSimulationUI() {
        const session = AppState.currentChatSession;
        const screen = document.getElementById('screen-container');
        screen.innerHTML = '';

        const practiceView = document.createElement('div');
        practiceView.className = 'fade-in-up flex flex-col h-full relative z-10';
        practiceView.innerHTML = `
            <!-- Header -->
            <div class="flex items-center justify-between px-container-padding py-3 bg-white/50 dark:bg-[#1a1c1c]/50 border-b border-[#eeeeee]/50 dark:border-white/5 backdrop-blur-md sticky top-0 z-10">
                <div class="flex items-center gap-2.5">
                    <button id="practice-back-btn" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container active:scale-95 transition-all">
                        <span class="material-symbols-outlined">arrow_back</span>
                    </button>
                    <div>
                        <h3 class="font-headline-md text-[14px] font-semibold text-on-surface leading-tight">${session.topic}</h3>
                        <span class="text-[9px] text-tertiary font-semibold uppercase tracking-wider font-label-md">Interactive Sim</span>
                    </div>
                </div>
                
                <button id="end-practice-btn" class="h-8 px-3 rounded-full bg-secondary text-on-secondary font-label-md text-[11px] shadow hover:opacity-90 active:scale-95 transition-all">
                    End & Review
                </button>
            </div>

            <!-- Chat Messages -->
            <div id="practice-chat-container" class="flex-grow overflow-y-auto px-container-padding py-4 space-y-4 min-h-[400px]">
                <!-- Dynamic list -->
            </div>

            <!-- Input Form -->
            <div class="p-3 bg-white/50 dark:bg-[#1a1c1c]/50 border-t border-[#eeeeee]/50 dark:border-white/5 backdrop-blur-md">
                <form id="practice-form" class="flex items-center gap-2">
                    <input type="text" id="practice-input" required placeholder="Simulate speech..." class="flex-grow h-11 px-4 rounded-full bg-surface-container-lowest dark:bg-[#202222] border-none font-body-md text-body-md text-on-surface custom-shadow placeholder:text-outline-variant dark:text-white">
                    <button type="submit" class="w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-md hover:opacity-90 active:scale-95 transition-all">
                        <span class="material-symbols-outlined">send</span>
                    </button>
                </form>
            </div>
        `;

        screen.appendChild(practiceView);

        const chatBox = practiceView.querySelector('#practice-chat-container');
        const form = practiceView.querySelector('#practice-form');
        const input = practiceView.querySelector('#practice-input');

        function updateChat() {
            chatBox.innerHTML = '';
            session.messages.forEach(msg => {
                const isUser = msg.role === 'user';
                const msgDiv = document.createElement('div');
                msgDiv.className = `flex ${isUser ? 'justify-end' : 'justify-start'} fade-in-up`;
                msgDiv.innerHTML = `
                    <div class="max-w-[85%] rounded-2xl px-4 py-3 custom-shadow ${
                        isUser 
                            ? 'bg-primary text-on-primary rounded-tr-none' 
                            : 'bg-surface-container-lowest dark:bg-[#202222] text-on-surface rounded-tl-none border border-[#eeeeee]/30 dark:border-white/5'
                    }">
                        <p class="font-body-md text-[14px] leading-relaxed">${msg.text}</p>
                    </div>
                `;
                chatBox.appendChild(msgDiv);
            });
            chatBox.scrollTop = chatBox.scrollHeight;
        }

        form.onsubmit = async (e) => {
            e.preventDefault();
            const text = input.value.trim();
            if (!text) return;

            session.messages.push({ role: 'user', text });
            updateChat();
            input.value = '';

            const loaderDiv = document.createElement('div');
            loaderDiv.className = 'flex justify-start';
            loaderDiv.id = 'practice-loader';
            loaderDiv.innerHTML = `
                <div class="bg-surface-container-lowest dark:bg-[#202222] rounded-2xl rounded-tl-none px-4 py-3 border border-[#eeeeee]/30 dark:border-white/5 custom-shadow typing-dots flex items-center gap-1">
                    <span></span><span></span><span></span>
                </div>
            `;
            chatBox.appendChild(loaderDiv);
            chatBox.scrollTop = chatBox.scrollHeight;

            try {
                const payload = session.messages.map(m => ({
                    role: m.role,
                    parts: [{ text: m.text }]
                }));
                const reply = await callGemini(payload, session.systemInstruction);
                
                const loader = chatBox.querySelector('#practice-loader');
                if (loader) loader.remove();

                session.messages.push({ role: 'model', text: reply });
                updateChat();

            } catch {
                const loader = chatBox.querySelector('#practice-loader');
                if (loader) loader.remove();
                showToast('AI response generation failed.', 'error');
            }
        };

        // End Practice Review evaluation
        practiceView.querySelector('#end-practice-btn').onclick = async () => {
            if (session.messages.length < 3) {
                showToast('Practice a few turns before evaluating.', 'warning');
                return;
            }

            showToast('Reviewing conversation...', 'insights');
            const transcript = session.messages.map(m => `${m.role === 'user' ? 'YOU' : 'OTHER'}: ${m.text}`).join('\n');
            const evalPrompt = `
                Evaluate this parent/teen roleplay:
                ${transcript}
                List Strengths, recommendations, and overall score out of 10.
            `;

            try {
                const result = await callGemini([{ role: 'user', parts: [{ text: evalPrompt }] }], "You are a communication analyzer helping families improve tone.");
                session.feedback = result;
                
                // Save practice session to backend DB
                await apiCall('/api/history/save', 'POST', session);

                showModal('Practice Report', `
                    <div class="space-y-4 max-h-[300px] overflow-y-auto pr-1">
                        <p class="font-body-md text-[13px] leading-relaxed whitespace-pre-line text-on-surface-variant">${result}</p>
                    </div>
                `, () => {
                    window.location.hash = '#home';
                }, 'Done', 'Close');
            } catch {
                showToast('Failed to analyze dialogue. Practice saved.', 'error');
                await apiCall('/api/history/save', 'POST', session);
                window.location.hash = '#home';
            }
        };

        practiceView.querySelector('#practice-back-btn').onclick = () => {
            showModal('Exit practice session?', 'This will discard the current progress.', () => {
                window.location.hash = '#practice';
            });
        };

        setTimeout(updateChat, 100);
    }

    // Questionnaire profile initialization first
    setTimeout(showProfileQuestionnaire, 100);

    return view;
});

// Connections Page
Router.register('#connections', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up px-container-padding py-6 space-y-6 relative z-10';

    const user = AppState.currentUser || { id: 'TW-8H4K2P91', subscription: 'free' };

    view.innerHTML = `
        <div class="flex items-center gap-2.5">
            <button onclick="window.location.hash='#home'" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container active:scale-95 transition-all">
                <span class="material-symbols-outlined">arrow_back</span>
            </button>
            <h2 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface font-semibold">Connections</h2>
        </div>

        <!-- ID Card -->
        <div class="bg-surface-container-lowest dark:bg-[#1e2020] p-5 rounded-3xl custom-shadow border border-[#eeeeee]/50 dark:border-white/5 space-y-3">
            <span class="text-[10px] text-outline font-label-md uppercase font-semibold block px-1 leading-none">Your Connection ID</span>
            <div class="flex items-center justify-between bg-surface-container dark:bg-[#202222] p-3 rounded-2xl">
                <span class="font-mono font-bold text-lg text-primary tracking-widest pl-2">${user.id}</span>
                <button id="copy-my-id-btn" class="w-10 h-10 rounded-full hover:bg-white/40 dark:hover:bg-white/10 flex items-center justify-center text-outline active:scale-95 transition-all">
                    <span class="material-symbols-outlined text-[20px]">content_copy</span>
                </button>
            </div>
            <p class="font-body-md text-[11px] text-on-surface-variant leading-relaxed px-1">Share this ID with a parent, guardian, or teenager to link accounts and sync communication goals.</p>
        </div>

        <!-- Add connections -->
        <div class="bg-surface-container-lowest dark:bg-[#1e2020] p-5 rounded-3xl custom-shadow border border-[#eeeeee]/50 dark:border-white/5 space-y-4">
            <h4 class="font-label-md text-label-md text-primary dark:text-[#bac9d3] font-semibold">Connect with others</h4>
            <div class="flex gap-2">
                <input type="text" id="connect-id-input" placeholder="e.g. TW-XXXXXX" class="flex-grow h-11 px-4 rounded-full bg-surface-container dark:bg-[#202222] border-none font-mono text-[14px] text-on-surface dark:text-white uppercase tracking-widest">
                <button id="send-connect-req-btn" class="h-11 px-5 rounded-full bg-primary text-on-primary font-label-md text-label-md shadow active:scale-95 transition-all">Send</button>
            </div>
        </div>

        <!-- Pending Requests -->
        <div id="connections-pending-box" class="space-y-3 hidden">
            <h4 class="font-label-md text-label-md text-outline uppercase tracking-wider font-semibold px-1">Pending Requests</h4>
            <div id="pending-requests-list" class="space-y-3"></div>
        </div>

        <!-- Connections List -->
        <div class="space-y-3">
            <h4 class="font-label-md text-label-md text-outline uppercase tracking-wider font-semibold px-1">Connected Accounts</h4>
            <div id="accepted-connections-list" class="space-y-3"></div>
        </div>
    `;

    const pendingBox = view.querySelector('#connections-pending-box');
    const pendingList = view.querySelector('#pending-requests-list');
    const acceptedList = view.querySelector('#accepted-connections-list');
    const connectInput = view.querySelector('#connect-id-input');

    async function loadConnections() {
        try {
            const data = await apiCall('/api/connections/list');
            
            // Render pending
            pendingList.innerHTML = '';
            if (data.pending.length > 0) {
                pendingBox.classList.remove('hidden');
                data.pending.forEach(p => {
                    const div = document.createElement('div');
                    div.className = 'bg-surface-container-lowest dark:bg-[#1e2020] p-3 rounded-2xl custom-shadow border border-[#eeeeee]/50 dark:border-white/5 flex items-center justify-between';
                    div.innerHTML = `
                        <div>
                            <span class="font-label-md text-[13px] font-semibold text-on-surface block leading-tight">${p.name}</span>
                            <span class="text-[10px] text-outline font-body-md uppercase font-semibold">${p.role}</span>
                        </div>
                        <div class="flex gap-2">
                            <button data-action="decline" data-id="${p.id}" class="respond-btn w-8 h-8 rounded-full border border-error text-error flex items-center justify-center hover:bg-error/5 active:scale-95 transition-all">
                                <span class="material-symbols-outlined text-[18px]">close</span>
                            </button>
                            <button data-action="accept" data-id="${p.id}" class="respond-btn w-8 h-8 rounded-full bg-tertiary text-on-tertiary flex items-center justify-center hover:opacity-90 active:scale-95 transition-all">
                                <span class="material-symbols-outlined text-[18px]">check</span>
                            </button>
                        </div>
                    `;
                    pendingList.appendChild(div);
                });
            } else {
                pendingBox.classList.add('hidden');
            }

            // Render accepted
            acceptedList.innerHTML = '';
            if (data.connections.length > 0) {
                data.connections.forEach(ac => {
                    const div = document.createElement('div');
                    div.className = 'bg-surface-container-lowest dark:bg-[#1e2020] p-4 rounded-2xl custom-shadow border border-tertiary/20 dark:border-tertiary/10 flex items-center justify-between';
                    div.innerHTML = `
                        <div class="flex items-center gap-3">
                            <div class="w-8 h-8 rounded-full bg-tertiary-container text-on-tertiary-container flex items-center justify-center">
                                <span class="material-symbols-outlined text-[18px]">${ac.role === 'teen' ? 'face' : 'supervisor_account'}</span>
                            </div>
                            <div>
                                <span class="font-label-md text-[13px] font-semibold text-on-surface block leading-tight">${ac.name}</span>
                                <span class="text-[10px] text-outline font-body-md uppercase font-semibold">${ac.role}</span>
                            </div>
                        </div>
                        <span class="px-2 py-0.5 rounded-full text-[9px] bg-tertiary-container text-on-tertiary-container font-semibold tracking-wider uppercase font-label-md">Connected</span>
                    `;
                    acceptedList.appendChild(div);
                });
            } else {
                acceptedList.innerHTML = `
                    <div class="text-center py-8 space-y-2">
                        <span class="material-symbols-outlined text-outline-variant text-4xl">group</span>
                        <p class="font-body-md text-body-md text-on-surface-variant">No connections established yet.</p>
                    </div>
                `;
            }

            // Bind respond click action
            view.querySelectorAll('.respond-btn').forEach(btn => {
                btn.onclick = async () => {
                    const requesterId = btn.getAttribute('data-id');
                    const action = btn.getAttribute('data-action');
                    try {
                        await apiCall('/api/connections/respond', 'POST', { requesterId, action });
                        showToast(`Request ${action}ed`, 'done');
                        loadConnections();
                    } catch {}
                };
            });

        } catch {}
    }

    view.querySelector('#copy-my-id-btn').onclick = () => {
        navigator.clipboard.writeText(user.id).then(() => {
            showToast('ID copied to clipboard', 'content_copy');
        });
    };

    view.querySelector('#send-connect-req-btn').onclick = async () => {
        const targetId = connectInput.value.trim().toUpperCase();
        if (!targetId) return;

        try {
            await apiCall('/api/connections/send', 'POST', { targetId });
            showToast('Connection request sent!', 'send');
            connectInput.value = '';
            loadConnections();
        } catch {}
    };

    setTimeout(loadConnections, 100);

    return view;
});

// Profile View
Router.register('#profile', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up px-container-padding py-6 space-y-6 relative z-10';

    const user = AppState.currentUser || { name: 'Alex', email: 'alex@test.com', role: 'teen', id: 'TW-8H4K2P91', subscription: 'free' };
    const roleLabel = user.role.charAt(0).toUpperCase() + user.role.slice(1);

    view.innerHTML = `
        <div class="flex items-center justify-between">
            <h2 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface font-semibold">Your Profile</h2>
            <button onclick="window.location.hash='#settings'" class="w-9 h-9 rounded-full bg-surface-container dark:bg-white/10 flex items-center justify-center hover:scale-105 active:scale-95 transition-all text-outline">
                <span class="material-symbols-outlined text-[20px]">settings</span>
            </button>
        </div>

        <div class="bg-surface-container-lowest dark:bg-[#1e2020] p-5 rounded-3xl custom-shadow border border-[#eeeeee]/50 dark:border-white/5 flex items-center gap-4">
            <div class="w-16 h-16 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center border-2 border-white dark:border-[#1a1c1c] shadow">
                <span class="material-symbols-outlined text-3xl font-semibold">${user.role === 'teen' ? 'face' : 'supervisor_account'}</span>
            </div>
            <div class="space-y-1">
                <h3 class="font-headline-md text-[18px] font-semibold text-on-surface leading-tight">${user.name}</h3>
                <p class="font-body-md text-[12px] text-on-surface-variant leading-none">${user.email}</p>
                <div class="pt-1 flex items-center gap-1.5">
                    <span class="px-2 py-0.5 rounded-full text-[9px] bg-secondary-container text-on-secondary-container font-semibold tracking-wider font-label-md uppercase">${user.role}</span>
                    <span class="px-2 py-0.5 rounded-full text-[9px] bg-primary text-on-primary font-semibold tracking-wider font-label-md uppercase">${user.subscription}</span>
                </div>
            </div>
        </div>

        <!-- Account Options -->
        <div class="bg-surface-container-lowest dark:bg-[#1e2020] rounded-3xl custom-shadow overflow-hidden border border-[#eeeeee]/50 dark:border-white/5">
            <button onclick="window.location.hash='#premium'" class="w-full flex items-center justify-between p-4 border-b border-[#eeeeee]/50 dark:border-white/5 hover:bg-surface-container/20 transition-all text-left">
                <div class="flex items-center gap-3">
                    <span class="material-symbols-outlined text-[#fbc02d]">workspace_premium</span>
                    <span class="font-label-md text-[13px] text-on-surface font-medium">Manage Subscription</span>
                </div>
                <span class="material-symbols-outlined text-outline text-[18px]">chevron_right</span>
            </button>
            
            <button id="toggle-role-btn" class="w-full flex items-center justify-between p-4 border-b border-[#eeeeee]/50 dark:border-white/5 hover:bg-surface-container/20 transition-all text-left">
                <div class="flex items-center gap-3 flex-grow">
                    <span class="material-symbols-outlined text-outline">swap_horiz</span>
                    <div class="flex-grow">
                        <span class="font-label-md text-[13px] text-on-surface font-medium block">Switch Role</span>
                        <span class="text-[10px] text-error font-body-md">Role locked. Contact support to change.</span>
                    </div>
                </div>
                <span class="material-symbols-outlined text-outline-variant text-[18px]">lock</span>
            </button>

            <button id="logout-btn" class="w-full flex items-center justify-between p-4 hover:bg-surface-container/20 transition-all text-left text-error">
                <div class="flex items-center gap-3">
                    <span class="material-symbols-outlined text-error">logout</span>
                    <span class="font-label-md text-[13px] font-semibold">Sign Out</span>
                </div>
            </button>
        </div>
    `;

    view.querySelector('#toggle-role-btn').onclick = () => {
        showModal('Role Switch Restricted', `
            <p>For safety and persistent memory integrity, verified user roles are locked.</p>
            <p class="text-[12px] mt-2">Changing roles requires contacting support or registering a new account profile.</p>
        `, null, 'Contact Support', 'Close');
    };

    view.querySelector('#logout-btn').onclick = () => {
        showModal('Sign out of Two-Way?', 'You will need to sign in again to access history.', () => {
            AppState.logout();
            showToast('Signed out', 'logout');
        });
    };

    return view;
});

// Settings & Theme Builder
Router.register('#settings', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up px-container-padding py-6 space-y-6 relative z-10';

    const currentTheme = AppState.currentUser?.themes?.current || 'light';

    view.innerHTML = `
        <div class="flex items-center gap-2.5">
            <button onclick="window.location.hash='#profile'" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container active:scale-95 transition-all">
                <span class="material-symbols-outlined">arrow_back</span>
            </button>
            <h2 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface font-semibold">Settings</h2>
        </div>

        <div class="space-y-4">
            <!-- App preferences -->
            <div class="bg-surface-container-lowest dark:bg-[#1e2020] rounded-3xl custom-shadow overflow-hidden border border-[#eeeeee]/50 dark:border-white/5">
                <div class="flex items-center justify-between p-4 border-b border-[#eeeeee]/50 dark:border-white/5">
                    <div class="flex items-center gap-3">
                        <span class="material-symbols-outlined text-outline">dark_mode</span>
                        <span class="font-label-md text-[13px] text-on-surface font-medium">Dark Theme</span>
                    </div>
                    <label class="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" id="dark-theme-toggle" class="sr-only peer" ${AppState.settings.darkMode ? 'checked' : ''}>
                        <div class="w-9 h-5 bg-[#dadada] dark:bg-[#43474a] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                    </label>
                </div>

                <div class="flex items-center justify-between p-4 border-b border-[#eeeeee]/50 dark:border-white/5">
                    <div class="flex items-center gap-3">
                        <span class="material-symbols-outlined text-outline">notifications_active</span>
                        <span class="font-label-md text-[13px] text-on-surface font-medium">Send Reminders</span>
                    </div>
                    <label class="relative inline-flex items-center cursor-pointer">
                        <input type="checkbox" id="notification-toggle" class="sr-only peer" ${AppState.settings.notifications ? 'checked' : ''}>
                        <div class="w-9 h-5 bg-[#dadada] dark:bg-[#43474a] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary"></div>
                    </label>
                </div>
            </div>

            <!-- Built-in Themes -->
            <div class="bg-surface-container-lowest dark:bg-[#1e2020] p-4 rounded-3xl custom-shadow border border-[#eeeeee]/50 dark:border-white/5 space-y-3">
                <h4 class="font-label-md text-label-md text-primary dark:text-[#bac9d3] font-semibold px-1">Select Theme Color</h4>
                <div class="grid grid-cols-4 gap-2">
                    <button data-theme="light" class="theme-select-btn h-10 rounded-xl border-2 ${currentTheme==='light'?'border-primary':'border-transparent'} bg-[#f9f9f9] text-[11px] font-label-md text-on-surface">Light</button>
                    <button data-theme="midnight" class="theme-select-btn h-10 rounded-xl border-2 ${currentTheme==='midnight'?'border-primary':'border-transparent'} bg-[#1e293b] text-white text-[11px] font-label-md">Midnight</button>
                    <button data-theme="ocean" class="theme-select-btn h-10 rounded-xl border-2 ${currentTheme==='ocean'?'border-primary':'border-transparent'} bg-[#0284c7] text-white text-[11px] font-label-md">Ocean</button>
                    <button data-theme="forest" class="theme-select-btn h-10 rounded-xl border-2 ${currentTheme==='forest'?'border-primary':'border-transparent'} bg-[#15803d] text-white text-[11px] font-label-md">Forest</button>
                    <button data-theme="lavender" class="theme-select-btn h-10 rounded-xl border-2 ${currentTheme==='lavender'?'border-primary':'border-transparent'} bg-[#7c3aed] text-white text-[11px] font-label-md">Lavender</button>
                    <button data-theme="sunset" class="theme-select-btn h-10 rounded-xl border-2 ${currentTheme==='sunset'?'border-primary':'border-transparent'} bg-[#ea580c] text-white text-[11px] font-label-md">Sunset</button>
                </div>
            </div>

            <!-- Theme Builder Button -->
            <button onclick="window.location.hash='#theme-builder'" class="w-full flex items-center justify-between p-4 rounded-3xl bg-surface-container-lowest dark:bg-[#1e2020] custom-shadow border border-[#eeeeee]/50 dark:border-white/5 hover:scale-[1.01] transition-transform text-left">
                <div class="flex items-center gap-3">
                    <span class="material-symbols-outlined text-outline">palette</span>
                    <span class="font-label-md text-[13px] text-on-surface font-medium">Custom Theme Builder</span>
                </div>
                <span class="material-symbols-outlined text-outline text-[18px]">chevron_right</span>
            </button>
        </div>
    `;

    const darkToggle = view.querySelector('#dark-theme-toggle');
    darkToggle.onchange = (e) => {
        AppState.saveSettings({ darkMode: e.target.checked });
        showToast(e.target.checked ? 'Dark theme enabled' : 'Light theme enabled', 'dark_mode');
    };

    const notifToggle = view.querySelector('#notification-toggle');
    notifToggle.onchange = (e) => {
        AppState.saveSettings({ notifications: e.target.checked });
        showToast(e.target.checked ? 'Reminders active' : 'Reminders disabled', 'notifications');
    };

    view.querySelectorAll('.theme-select-btn').forEach(btn => {
        btn.onclick = async () => {
            const theme = btn.getAttribute('data-theme');
            try {
                const res = await apiCall('/api/profile/update', 'POST', {
                    themes: {
                        current: theme,
                        custom: AppState.currentUser?.themes?.custom || [],
                        customSelected: AppState.currentUser?.themes?.customSelected || null
                    }
                });
                AppState.updateCachedUser(res.user);
                showToast(`Applied theme: ${theme.toUpperCase()}`, 'palette');
                Router.handleHashChange();
            } catch {}
        };
    });

    return view;
});

// Custom Theme Builder Screen
Router.register('#theme-builder', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up px-container-padding py-6 space-y-6 relative z-10';

    const isFree = AppState.currentUser?.subscription === 'free';

    view.innerHTML = `
        <div class="flex items-center gap-2.5">
            <button onclick="window.location.hash='#settings'" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container active:scale-95 transition-all">
                <span class="material-symbols-outlined">arrow_back</span>
            </button>
            <h2 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface font-semibold">Theme Builder</h2>
        </div>

        <div class="${isFree ? 'premium-locked-layer' : ''} space-y-4">
            <div class="bg-surface-container-lowest dark:bg-[#1e2020] p-5 rounded-3xl custom-shadow border border-[#eeeeee]/50 dark:border-white/5 space-y-4">
                <div>
                    <label class="font-label-md text-label-md text-outline block mb-1 font-semibold">Background Color</label>
                    <input type="color" id="theme-color-bg" value="#f9f9f9" class="w-full h-10 border-none rounded cursor-pointer">
                </div>
                <div>
                    <label class="font-label-md text-label-md text-outline block mb-1 font-semibold">Accent Color</label>
                    <input type="color" id="theme-color-accent" value="#526069" class="w-full h-10 border-none rounded cursor-pointer">
                </div>
                <div>
                    <label class="font-label-md text-label-md text-outline block mb-1 font-semibold">Chat Bubble Color</label>
                    <input type="color" id="theme-color-bubbles" value="#ecdeee" class="w-full h-10 border-none rounded cursor-pointer">
                </div>
                <div>
                    <label class="font-label-md text-label-md text-outline block mb-1 font-semibold">Custom Name</label>
                    <input type="text" id="theme-custom-name" placeholder="My Custom Theme" class="w-full h-10 px-3 rounded-xl bg-surface-container dark:bg-[#202222] border-none font-body-md text-on-surface">
                </div>

                <button id="save-custom-theme-btn" class="w-full h-touch-target bg-primary text-on-primary font-label-md text-label-md rounded-full shadow hover:opacity-90 active:scale-95 transition-all">
                    Apply & Save Custom Theme
                </button>
            </div>
        </div>

        ${isFree ? `
            <div class="bg-error-container text-on-error-container p-4 rounded-3xl border border-error/20 text-center space-y-2">
                <p class="font-body-md text-[12px]">The Custom Theme Builder requires a Premium or Gold subscription level.</p>
                <button onclick="window.location.hash='#premium'" class="h-9 px-4 rounded-full bg-error text-white font-label-md text-[11px] active:scale-95 transition-transform">Upgrade Now</button>
            </div>
        ` : ''}
    `;

    if (!isFree) {
        view.querySelector('#save-custom-theme-btn').onclick = async () => {
            const primary = view.querySelector('#theme-color-accent').value;
            const secondary = view.querySelector('#theme-color-bubbles').value;
            const tertiary = view.querySelector('#theme-color-bg').value;
            const name = view.querySelector('#theme-custom-name').value.trim() || 'My Custom Theme';
            const themeId = 'custom-' + Date.now();

            const newTheme = { id: themeId, name, primary, secondary, tertiary };

            try {
                const userThemes = AppState.currentUser?.themes || { current: 'light', custom: [] };
                userThemes.current = 'custom';
                userThemes.custom.push(newTheme);
                userThemes.customSelected = themeId;

                const res = await apiCall('/api/profile/update', 'POST', { themes: userThemes });
                AppState.updateCachedUser(res.user);
                showToast('Custom theme applied successfully!', 'palette');
                Router.handleHashChange();
            } catch {}
        };
    }

    return view;
});

// Premium Page
Router.register('#premium', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up px-container-padding py-6 space-y-6 relative z-10';

    const currentSub = AppState.currentUser?.subscription || 'free';

    view.innerHTML = `
        <div class="flex items-center gap-2.5">
            <button onclick="window.location.hash='#profile'" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container active:scale-95 transition-all">
                <span class="material-symbols-outlined">arrow_back</span>
            </button>
            <h2 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface font-semibold">Subscriptions</h2>
        </div>

        <div class="space-y-4">
            <!-- Free Card -->
            <div class="p-4 rounded-3xl bg-surface-container-lowest dark:bg-[#1e2020] custom-shadow border-2 ${currentSub==='free'?'border-primary':'border-transparent'} space-y-3">
                <div class="flex justify-between items-center">
                    <span class="font-headline-md text-[16px] font-bold text-on-surface">Free Tier</span>
                    ${currentSub==='free'?'<span class="px-2.5 py-0.5 rounded-full text-[9px] bg-primary text-on-primary font-semibold uppercase tracking-wider font-label-md">Active</span>':''}
                </div>
                <p class="font-body-md text-[11px] text-on-surface-variant leading-relaxed">Basic translations, speech-to-text, 30 days history logs, 1 coach personality and up to 2 connections.</p>
            </div>

            <!-- Premium Card -->
            <div class="p-4 rounded-3xl bg-gradient-to-br from-secondary-container to-primary-container dark:from-[#312638] dark:to-[#263138] custom-shadow border-2 ${currentSub==='premium'?'border-primary':'border-transparent'} space-y-3">
                <div class="flex justify-between items-center">
                    <div>
                        <span class="font-headline-md text-[16px] font-bold text-on-surface block">Premium Plan</span>
                        <span class="text-[11px] font-label-md text-secondary font-semibold">$7.99/mo or $69.99/yr</span>
                    </div>
                    ${currentSub==='premium'?'<span class="px-2.5 py-0.5 rounded-full text-[9px] bg-primary text-on-primary font-semibold uppercase tracking-wider font-label-md">Active</span>':''}
                </div>
                <p class="font-body-md text-[11px] text-on-surface-variant leading-relaxed">Unlimited translations, all coach personalities, full memory contexts, theme customization, and up to 10 connections.</p>
                ${currentSub!=='premium'?`<button data-sub="premium" class="sub-btn h-9 px-4 rounded-full bg-primary text-on-primary font-label-md text-[11px] shadow active:scale-95 transition-all">Select Premium</button>`:''}
            </div>

            <!-- Gold Card -->
            <div class="p-4 rounded-3xl bg-[#fffde7] dark:bg-[#383726] custom-shadow border-2 ${currentSub==='gold'?'border-primary':'border-transparent'} space-y-3">
                <div class="flex justify-between items-center">
                    <div>
                        <span class="font-headline-md text-[16px] font-bold text-on-surface block">Gold Plan</span>
                        <span class="text-[11px] font-label-md text-[#ca8a04] font-semibold">$14.99/mo or $129.99/yr</span>
                    </div>
                    ${currentSub==='gold'?'<span class="px-2.5 py-0.5 rounded-full text-[9px] bg-primary text-on-primary font-semibold uppercase tracking-wider font-label-md">Active</span>':''}
                </div>
                <p class="font-body-md text-[11px] text-on-surface-variant leading-relaxed">Everything in Premium plus family linked accounts plan, weekly communication reports, exclusive themes, and unlimited connections.</p>
                ${currentSub!=='gold'?`<button data-sub="gold" class="sub-btn h-9 px-4 rounded-full bg-[#fbc02d] text-on-surface font-label-md text-[11px] shadow active:scale-95 transition-all">Select Gold</button>`:''}
            </div>
        </div>
    `;

    view.querySelectorAll('.sub-btn').forEach(btn => {
        btn.onclick = async () => {
            const sub = btn.getAttribute('data-sub');
            try {
                const res = await apiCall('/api/profile/update', 'POST', { subscription: sub });
                AppState.updateCachedUser(res.user);
                showToast(`Upgraded subscription: ${sub.toUpperCase()}`, 'verified_user');
                Router.handleHashChange();
            } catch {}
        };
    });

    return view;
});

// Learn Screen
Router.register('#learn', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up px-container-padding py-6 space-y-6 relative z-10';

    const articles = [
        { title: 'Active Listening vs. Fixing Problems', category: 'Listening', desc: 'How to ask for silence instead of immediate solutions when discussing emotional stress.', readTime: '4 min read', icon: 'hearing' },
        { title: 'Constructive vs. Accusatory Feedback', category: 'Conflict', desc: 'Shifting your vocabulary from "You always..." statements to "I feel..." statements.', readTime: '6 min read', icon: 'chat' },
        { title: 'Cool Down Techniques in Heated Talks', category: 'Self-control', desc: 'Simple steps to pause, breathe, and defer discussions when tempers start to flare.', readTime: '5 min read', icon: 'air' }
    ];

    view.innerHTML = `
        <h2 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface font-semibold">Learn Library</h2>
        <div class="space-y-4">
            ${articles.map(article => `
                <div class="bg-surface-container-lowest dark:bg-[#1e2020] p-4 rounded-3xl custom-shadow border border-[#eeeeee]/50 dark:border-white/5 flex gap-4 cursor-pointer">
                    <div class="w-16 h-16 rounded-2xl bg-surface-container dark:bg-white/10 flex items-center justify-center shrink-0">
                        <span class="material-symbols-outlined text-[26px] text-primary dark:text-[#bac9d3]">${article.icon}</span>
                    </div>
                    <div class="space-y-1.5">
                        <div class="flex items-center gap-2">
                            <span class="text-[9px] uppercase font-semibold text-tertiary tracking-wider font-label-md">${article.category}</span>
                            <span class="w-1 h-1 rounded-full bg-outline-variant"></span>
                            <span class="text-[10px] text-outline font-body-md">${article.readTime}</span>
                        </div>
                        <h4 class="font-headline-md text-[14px] font-semibold text-on-surface leading-snug">${article.title}</h4>
                    </div>
                </div>
            `).join('')}
        </div>
    `;

    return view;
});

// Notifications
Router.register('#notifications', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up px-container-padding py-6 space-y-6 relative z-10';
    view.innerHTML = `
        <div class="flex items-center gap-2.5">
            <button onclick="window.location.hash='#home'" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container active:scale-95 transition-all">
                <span class="material-symbols-outlined">arrow_back</span>
            </button>
            <h2 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface font-semibold">Notifications</h2>
        </div>
        <div class="space-y-4">
            <div class="bg-surface-container-lowest dark:bg-[#1e2020] p-4 rounded-3xl custom-shadow border border-[#eeeeee]/50 dark:border-white/5 flex gap-3 border-l-4 border-l-primary">
                <div class="w-9 h-9 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                    <span class="material-symbols-outlined text-[18px]">lightbulb</span>
                </div>
                <div class="space-y-1">
                    <div class="flex items-center justify-between">
                        <span class="font-headline-md text-[13px] font-semibold text-on-surface">Daily Tip: Try an "I" Statement</span>
                        <span class="text-[9px] text-outline font-body-md">1 hour ago</span>
                    </div>
                    <p class="font-body-md text-[11px] text-on-surface-variant leading-relaxed">Practice framing chores debates by saying "I feel overwhelmed when..." instead of accusing.</p>
                </div>
            </div>
        </div>
    `;
    return view;
});

// History Screen
Router.register('#history', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up px-container-padding py-6 space-y-6 relative z-10';
    view.innerHTML = `
        <h2 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface font-semibold">Your History</h2>
        <div id="history-list" class="space-y-4"></div>
    `;

    const list = view.querySelector('#history-list');

    async function loadHistory() {
        try {
            const data = await apiCall('/api/history/list');
            list.innerHTML = '';
            
            if (data.history.length === 0) {
                list.innerHTML = `
                    <div class="text-center py-12">
                        <span class="material-symbols-outlined text-outline-variant text-5xl">folder_open</span>
                        <p class="font-body-md text-body-md text-on-surface-variant mt-2">No histories saved yet.</p>
                    </div>
                `;
                return;
            }

            data.history.forEach(item => {
                const itemCard = document.createElement('div');
                itemCard.className = 'bg-surface-container-lowest dark:bg-[#1e2020] p-4 rounded-3xl custom-shadow border border-[#eeeeee]/50 dark:border-white/5 flex flex-col gap-2 relative';
                
                let icon = 'chat';
                let label = 'Translation';
                let details = '';

                if (item.type === 'translation') {
                    icon = 'translate';
                    label = 'Tone Translation';
                    details = `<p class="font-body-md text-[13px] text-on-surface-variant line-clamp-2 italic">"${item.translated}"</p>`;
                } else if (item.type === 'coach') {
                    icon = 'psychology';
                    label = 'AI Dialog Coach';
                    const lastMsg = item.messages[item.messages.length - 1]?.text || 'No messages';
                    details = `<p class="font-body-md text-[13px] text-on-surface-variant line-clamp-2">Last: "${lastMsg}"</p>`;
                } else if (item.type === 'practice') {
                    icon = 'forum';
                    label = 'Scenario Practice';
                    details = `<p class="font-body-md text-[13px] text-on-surface-variant line-clamp-2">Topic: ${item.topic}</p>`;
                }

                const dateStr = new Date(item.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

                itemCard.innerHTML = `
                    <div class="flex items-center justify-between">
                        <div class="flex items-center gap-2">
                            <span class="material-symbols-outlined text-[18px] text-primary dark:text-[#bac9d3]">${icon}</span>
                            <span class="font-label-md text-label-md text-on-surface font-semibold">${label}</span>
                        </div>
                        <span class="text-[10px] text-outline font-body-md">${dateStr}</span>
                    </div>
                    <div class="mt-1">${details}</div>
                `;
                list.appendChild(itemCard);
            });
        } catch {}
    }

    setTimeout(loadHistory, 100);
    return view;
});

// Mock implementations for dialogue evaluation/subtext helper
Router.register('#parent-view', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up px-container-padding py-6 space-y-6 relative z-10';
    view.innerHTML = `
        <div class="flex items-center gap-2.5">
            <button onclick="window.location.hash='#home'" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container active:scale-95 transition-all">
                <span class="material-symbols-outlined">arrow_back</span>
            </button>
            <h2 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface font-semibold">Perspective Analyzer</h2>
        </div>
        <p class="font-body-md text-body-md text-on-surface-variant">Analyze what parents actually hear when you send messages.</p>
        <div class="space-y-4">
            <textarea id="subtext-input" rows="4" placeholder="Type a draft message..." class="w-full rounded-2xl bg-surface-container-lowest dark:bg-[#1e2020] border-none font-body-md p-4 dark:text-white"></textarea>
            <button id="subtext-btn" class="w-full h-touch-target bg-primary text-on-primary font-label-md text-label-md rounded-full shadow">Analyze Subtext</button>
            <div id="subtext-result" class="hidden bg-surface-container-lowest dark:bg-[#1e2020] p-4 rounded-3xl border border-tertiary/20 font-body-md text-[13px] text-on-surface-variant leading-relaxed"></div>
        </div>
    `;

    const btn = view.querySelector('#subtext-btn');
    const input = view.querySelector('#subtext-input');
    const res = view.querySelector('#subtext-result');

    btn.onclick = async () => {
        const text = input.value.trim();
        if (!text) return;
        btn.disabled = true;
        try {
            const reply = await callGemini([{ role: 'user', parts: [{ text }] }], "You are a parenting coach. Analyze what parents/teens fear when they read this message.");
            res.textContent = reply;
            res.classList.remove('hidden');
        } catch {} finally {
            btn.disabled = false;
        }
    };
    return view;
});

Router.register('#feedback', () => {
    const view = document.createElement('div');
    view.className = 'fade-in-up px-container-padding py-6 space-y-6 relative z-10';
    view.innerHTML = `
        <div class="flex items-center gap-2.5">
            <button onclick="window.location.hash='#home'" class="w-8 h-8 rounded-full flex items-center justify-center hover:bg-surface-container active:scale-95 transition-all">
                <span class="material-symbols-outlined">arrow_back</span>
            </button>
            <h2 class="font-headline-lg-mobile text-headline-lg-mobile text-on-surface font-semibold">Dialogue Review</h2>
        </div>
        <p class="font-body-md text-body-md text-on-surface-variant">Paste conversations here to get feedback reports.</p>
        <div class="space-y-4">
            <textarea id="diag-input" rows="4" placeholder="Paste dialogue transcript..." class="w-full rounded-2xl bg-surface-container-lowest dark:bg-[#1e2020] border-none font-body-md p-4 dark:text-white"></textarea>
            <button id="diag-btn" class="w-full h-touch-target bg-primary text-on-primary font-label-md text-label-md rounded-full shadow">Review Dialogue</button>
            <div id="diag-result" class="hidden bg-surface-container-lowest dark:bg-[#1e2020] p-4 rounded-3xl border border-tertiary/20 font-body-md text-[13px] text-on-surface-variant leading-relaxed"></div>
        </div>
    `;

    const btn = view.querySelector('#diag-btn');
    const input = view.querySelector('#diag-input');
    const res = view.querySelector('#diag-result');

    btn.onclick = async () => {
        const text = input.value.trim();
        if (!text) return;
        btn.disabled = true;
        try {
            const reply = await callGemini([{ role: 'user', parts: [{ text }] }], "Analyze this conversation and point out triggers and better wording suggestions.");
            res.textContent = reply;
            res.classList.remove('hidden');
        } catch {} finally {
            btn.disabled = false;
        }
    };
    return view;
});

// ==========================================
// 7. INITIALIZATION
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    AppState.init();
    Router.init();
    
    setTimeout(() => {
        initWebGLShader();
    }, 200);
});
