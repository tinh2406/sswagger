"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderSwaggerUI = renderSwaggerUI;
const fs_1 = __importDefault(require("fs"));
const path_1 = require("path");
const stylePath = (0, path_1.join)(__dirname, 'style.css');
const jsPath = (0, path_1.join)(__dirname, 'script.js');
function renderSwaggerUI(options) {
    const style = fs_1.default.readFileSync(stylePath, 'utf8');
    const script = fs_1.default.readFileSync(jsPath, 'utf8');
    return `
    <!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>S-Swagger</title>
    <script>
        const options = ${JSON.stringify(options)};
        console.log(options);
    </script>
    <style>
        ${style}
    </style>
</head>

<body>
    <header id="app-header">
        <div class="header-content">
            <div class="header-left">
                <div class="logo-small">S-Swagger</div>
                <div id="server-container"></div>
            </div>
            <div class="header-right">
                <select id="header-profile-select" class="header-profile-select" title="Switch Profile"></select>
                <button class="btn-authorize" onclick="document.getElementById('auth-modal').style.display='block'">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
                        stroke-linejoin="round">
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                        <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
                    </svg>
                    Authorize
                </button>
            </div>
        </div>
    </header>

    <div id="swagger-ui">
        <div class="loading">Loading API Definition...</div>
    </div>

    <!-- Auth Modal -->
    <div id="auth-modal" class="modal">
        <div class="modal-content">
            <div class="modal-header">
                <h3>Authorization Profiles</h3>
                <button class="close-modal">&times;</button>
            </div>
            <div class="modal-body">
                <!-- Profile Management -->
                <div class="profile-management">
                    <div class="input-group profile-select-group">
                        <label>Profile</label>
                        <div class="profile-controls">
                            <select id="auth-profile-select" class="modal-select"></select>
                            <button id="auth-new-profile-btn" class="btn-icon" title="New Profile">+</button>
                            <button id="auth-delete-profile-btn" class="btn-icon danger"
                                title="Delete Profile">&times;</button>
                        </div>
                    </div>
                    <div class="input-group" id="profile-name-group" style="display: none;">
                        <label>Profile Name</label>
                        <input type="text" id="auth-profile-name" class="modal-input" placeholder="e.g. Admin User">
                    </div>
                </div>

                <hr class="modal-divider">

                <div class="input-group">
                    <label>Type</label>
                    <select id="auth-type-select" class="modal-select">
                        <option value="bearer">Bearer Token</option>
                        <option value="basic">Basic Auth</option>
                        <option value="apikey">API Key</option>
                    </select>
                </div>

                <!-- Bearer -->
                <div id="auth-bearer-group" class="auth-group">
                    <div class="input-group">
                        <label>Token</label>
                        <div class="input-wrapper">
                            <span class="input-prefix">Bearer</span>
                            <input type="text" id="auth-bearer-token" placeholder="e.g. eyJhbGciOi...">
                        </div>
                    </div>
                </div>

                <!-- Basic -->
                <div id="auth-basic-group" class="auth-group" style="display: none;">
                    <div class="input-group">
                        <label>Username</label>
                        <input type="text" id="auth-basic-username" class="modal-input" placeholder="Username">
                    </div>
                    <div class="input-group">
                        <label>Password</label>
                        <input type="password" id="auth-basic-password" class="modal-input" placeholder="Password">
                    </div>
                </div>

                <!-- API Key -->
                <div id="auth-apikey-group" class="auth-group" style="display: none;">
                    <div class="input-group">
                        <label>Key</label>
                        <input type="text" id="auth-apikey-key" class="modal-input" placeholder="e.g. X-API-Key">
                    </div>
                    <div class="input-group">
                        <label>Value</label>
                        <input type="text" id="auth-apikey-value" class="modal-input" placeholder="Value">
                    </div>
                    <div class="input-group">
                        <label>Add to</label>
                        <select id="auth-apikey-location" class="modal-select">
                            <option value="header">Header</option>
                            <option value="query">Query Params</option>
                        </select>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <button class="btn-modal-secondary close-modal">Close</button>
                <button id="auth-save-btn" class="btn-modal-primary">Authorize</button>
                <button id="auth-logout-btn" class="btn-modal-danger" style="display: none;">Logout</button>
            </div>
        </div>
    </div>
    <!-- Runner Modal -->
    <div id="runner-modal" class="modal runner-modal">
        <div class="modal-content runner-content">
            <div class="runner-header">
                <div class="runner-tabs-wrapper">
                    <button id="runner-scroll-left" class="runner-scroll-btn hidden">&lt;</button>
                    <div id="runner-tabs-container" class="runner-tabs-container">
                        <div id="runner-tabs" class="runner-tabs">
                            <!-- Tabs injected here -->
                            <button id="runner-new-tab-btn" class="runner-new-tab">+</button>
                        </div>
                    </div>
                    <button id="runner-scroll-right" class="runner-scroll-btn hidden">&gt;</button>
                </div>
                <button class="close-modal runner-close">&times;</button>
            </div>
            <div class="runner-body">
                <div id="runner-empty-state" class="runner-empty-state">
                    <p>Select a request or open a new tab to get started.</p>
                </div>
                <div id="runner-workspace" class="runner-workspace" style="display: none;">
                    <!-- URL Bar -->
                    <div class="runner-url-bar">
                        <div class="custom-dropdown" id="runner-method-dropdown" tabindex="0">
                            <div class="dropdown-selected" id="runner-method-selected">GET</div>
                            <div class="dropdown-options" id="runner-method-options">
                                <!-- Options will be populated by JS -->
                            </div>
                        </div>
                        <input type="text" id="runner-url" class="runner-url-input" placeholder="Enter request URL">
                        <button id="runner-send-btn" class="btn-execute runner-send-btn">Send</button>
                    </div>

                    <!-- Request Panes -->
                    <div class="runner-request-section">
                        <div class="runner-pane-tabs">
                            <button class="runner-pane-tab active" data-pane="params">Params</button>
                            <button class="runner-pane-tab" data-pane="auth">Authorization</button>
                            <button class="runner-pane-tab" data-pane="headers">Headers</button>
                            <button class="runner-pane-tab" data-pane="body">Body</button>
                        </div>
                        <div class="runner-pane-content">
                            <div id="pane-params" class="runner-pane active">
                                <div id="runner-params-container"></div>
                            </div>
                            <div id="pane-auth" class="runner-pane">
                                <div class="input-group">
                                    <label>Auth Type</label>
                                    <div class="custom-dropdown" id="runner-auth-dropdown" tabindex="0">
                                        <div class="dropdown-selected" id="runner-auth-selected">Inherit from Profile
                                        </div>
                                        <div class="dropdown-options" id="runner-auth-options">
                                            <!-- Options populated by JS -->
                                        </div>
                                    </div>
                                </div>
                                <div id="runner-auth-inputs">
                                    <!-- Dynamic Inputs will be injected here -->
                                </div>
                            </div>
                            <div id="pane-headers" class="runner-pane">
                                <div id="runner-headers-container"></div>
                            </div>
                            <div id="pane-body" class="runner-pane">
                                <div class="body-type-selector">
                                    <label><input type="radio" name="body-type" value="none"> none</label>
                                    <label><input type="radio" name="body-type" value="form-data"> form-data</label>
                                    <label><input type="radio" name="body-type" value="x-www-form-urlencoded">
                                        x-www-form-urlencoded</label>
                                    <label><input type="radio" name="body-type" value="raw"> raw</label>
                                    <label><input type="radio" name="body-type" value="binary"> binary</label>
                                </div>

                                <div id="body-content-container">
                                    <div id="body-none" class="body-section">
                                        <div class="body-empty-msg">This request does not have a body</div>
                                    </div>

                                    <div id="body-form-data" class="body-section" style="display:none;">
                                        <div id="body-form-data-container"></div>
                                    </div>

                                    <div id="body-urlencoded" class="body-section" style="display:none;">
                                        <div id="body-urlencoded-container"></div>
                                    </div>

                                    <div id="body-raw" class="body-section" style="display:none;">
                                        <div class="raw-controls">
                                            <div class="raw-type-dropdown" id="runner-body-raw-type-dropdown"
                                                tabindex="0">
                                                <div class="raw-type-selected" id="runner-body-raw-selected">JSON</div>
                                                <div class="raw-type-options" id="runner-body-raw-options">
                                                    <!-- Options injected by JS -->
                                                </div>
                                            </div>
                                            <button id="runner-body-format-btn"
                                                class="btn-secondary btn-sm">Format</button>
                                        </div>

                                        <div class="code-editor-container" id="runner-code-editor-container">
                                            <pre class="editor-highlight-layer" id="runner-body-highlight"
                                                aria-hidden="true"><code class="language-json"></code></pre>
                                            <textarea id="runner-body-input" class="editor-input-layer"
                                                spellcheck="false"></textarea>
                                            <ul id="editor-suggestion-box" class="editor-suggestions"></ul>
                                            <div id="editor-caret-mirror" class="editor-caret-mirror"></div>
                                            <div id="editor-error-marker" class="editor-error-marker"></div>
                                        </div>
                                        <div id="editor-status-bar" class="editor-status-bar"></div>
                                    </div>

                                    <div id="body-binary" class="body-section" style="display:none;">
                                        <div class="input-group">
                                            <div class="file-input-wrapper">
                                                <div class="file-input-btn">Choose File</div>
                                                <span class="file-input-text" id="runner-body-file-text">No file
                                                    chosen</span>
                                                <input type="file" id="runner-body-file">
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Response Section -->
                    <div class="runner-response-section">
                        <div class="runner-response-header">
                            <span>Response</span>
                            <span id="runner-status" class="runner-status"></span>
                            <span id="runner-time" class="runner-meta"></span>
                            <span id="runner-size" class="runner-meta"></span>
                        </div>
                        <div class="runner-response-body">
                            <pre id="runner-response-preview">Hit Send to get a response</pre>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
    <script>
        ${script}
    </script>
</body>

</html>
    `;
}
