console.log('Script.js loaded');
document.addEventListener('DOMContentLoaded', async () => {
    const ui = document.getElementById('swagger-ui');
    const appHeader = document.getElementById('app-header');
    const serverContainer = document.getElementById('server-container');

    // Auth Elements
    const authModal = document.getElementById('auth-modal');
    const authSaveBtn = document.getElementById('auth-save-btn');
    const authLogoutBtn = document.getElementById('auth-logout-btn'); // Now acts as "Clear/Reset"
    const closeButtons = document.querySelectorAll('.close-modal');
    const authTypeSelect = document.getElementById('auth-type-select');

    // Profile Elements
    const profileSelect = document.getElementById('auth-profile-select');
    const headerProfileSelect = document.getElementById('header-profile-select');
    const newProfileBtn = document.getElementById('auth-new-profile-btn');
    const deleteProfileBtn = document.getElementById('auth-delete-profile-btn');
    const profileNameGroup = document.getElementById('profile-name-group');
    const profileNameInput = document.getElementById('auth-profile-name');

    // Auth Inputs
    const authGroups = {
        bearer: document.getElementById('auth-bearer-group'),
        basic: document.getElementById('auth-basic-group'),
        apikey: document.getElementById('auth-apikey-group')
    };

    const inputs = {
        bearer: document.getElementById('auth-bearer-token'),
        basicUser: document.getElementById('auth-basic-username'),
        basicPass: document.getElementById('auth-basic-password'),
        apiKeyKey: document.getElementById('auth-apikey-key'),
        apiKeyValue: document.getElementById('auth-apikey-value'),
        apiKeyLoc: document.getElementById('auth-apikey-location')
    };

    // Auth State
    let profiles = JSON.parse(localStorage.getItem('swagger_auth_profiles')) || [];
    let currentProfileId = localStorage.getItem('swagger_active_profile_id') || null;

    // Ensure at least one default profile if empty
    if (profiles.length === 0) {
        const defaultProfile = { id: 'default', name: 'Default Profile', type: 'bearer', value: '' };
        profiles.push(defaultProfile);
        currentProfileId = 'default';
        saveProfiles();
    }

    // Sticky Header Logic
    window.addEventListener('scroll', () => {
        if (window.scrollY > 10) {
            appHeader.classList.add('is-stuck');
        } else {
            appHeader.classList.remove('is-stuck');
        }
    });

    // Auth Event Listeners
    closeButtons.forEach(btn => btn.addEventListener('click', () => authModal.style.display = 'none'));

    window.onclick = (event) => {
        if (event.target === authModal) {
            authModal.style.display = 'none';
        }
    };

    authTypeSelect.addEventListener('change', (e) => {
        const type = e.target.value;
        Object.values(authGroups).forEach(g => g.style.display = 'none');
        authGroups[type].style.display = 'block';
    });

    // Profile Management Logic
    function saveProfiles() {
        localStorage.setItem('swagger_auth_profiles', JSON.stringify(profiles));
        localStorage.setItem('swagger_active_profile_id', currentProfileId);
    }

    function renderProfiles() {
        const options = profiles.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
        profileSelect.innerHTML = options;
        headerProfileSelect.innerHTML = options;

        profileSelect.value = currentProfileId;
        headerProfileSelect.value = currentProfileId;

        loadProfileToUI(currentProfileId);
    }

    function loadProfileToUI(id) {
        const profile = profiles.find(p => p.id === id);
        if (!profile) return;

        // Set Name
        profileNameInput.value = profile.name;

        // Set Type
        authTypeSelect.value = profile.type;
        authTypeSelect.dispatchEvent(new Event('change'));

        // Set Values
        // Clear all first
        inputs.bearer.value = '';
        inputs.basicUser.value = '';
        inputs.basicPass.value = '';
        inputs.apiKeyKey.value = '';
        inputs.apiKeyValue.value = '';

        if (profile.type === 'bearer') {
            inputs.bearer.value = profile.value || '';
        } else if (profile.type === 'basic') {
            inputs.basicUser.value = profile.value?.user || '';
            inputs.basicPass.value = profile.value?.pass || '';
        } else if (profile.type === 'apikey') {
            inputs.apiKeyKey.value = profile.value?.key || '';
            inputs.apiKeyValue.value = profile.value?.value || '';
            inputs.apiKeyLoc.value = profile.value?.loc || 'header';
        }
    }

    profileSelect.addEventListener('change', (e) => {
        currentProfileId = e.target.value;
        headerProfileSelect.value = currentProfileId; // Sync header
        saveProfiles();
        loadProfileToUI(currentProfileId);
        updateAuthButtonState(); // Update button text immediately
    });

    headerProfileSelect.addEventListener('change', (e) => {
        currentProfileId = e.target.value;
        profileSelect.value = currentProfileId; // Sync modal
        saveProfiles();
        loadProfileToUI(currentProfileId);
        updateAuthButtonState();
    });

    newProfileBtn.addEventListener('click', () => {
        const newId = 'profile_' + Date.now();
        const newProfile = {
            id: newId,
            name: 'New Profile',
            type: 'bearer',
            value: ''
        };
        profiles.push(newProfile);
        currentProfileId = newId;
        saveProfiles();
        renderProfiles();

        // Show name input for editing
        profileNameGroup.style.display = 'block';
        profileNameInput.focus();
        profileNameInput.select();
    });

    deleteProfileBtn.addEventListener('click', () => {
        if (profiles.length <= 1) {
            alert('Cannot delete the last profile.');
            return;
        }
        if (confirm('Delete this profile?')) {
            profiles = profiles.filter(p => p.id !== currentProfileId);
            currentProfileId = profiles[0].id;
            saveProfiles();
            renderProfiles();
        }
    });

    // Auto-save name on change
    profileNameInput.addEventListener('input', (e) => {
        const profile = profiles.find(p => p.id === currentProfileId);
        if (profile) {
            profile.name = e.target.value;
            // Update select option text
            const option = profileSelect.querySelector(`option[value="${currentProfileId}"]`);
            if (option) option.textContent = e.target.value;

            const headerOption = headerProfileSelect.querySelector(`option[value="${currentProfileId}"]`);
            if (headerOption) headerOption.textContent = e.target.value;

            saveProfiles();
            updateAuthButtonState();
        }
    });

    // Toggle name input visibility
    profileNameGroup.style.display = 'block'; // Always show for now to allow editing

    authSaveBtn.addEventListener('click', () => {
        const profile = profiles.find(p => p.id === currentProfileId);
        if (!profile) return;

        const type = authTypeSelect.value;
        profile.type = type;

        if (type === 'bearer') {
            profile.value = inputs.bearer.value.trim();
        } else if (type === 'basic') {
            profile.value = {
                user: inputs.basicUser.value.trim(),
                pass: inputs.basicPass.value.trim()
            };
        } else if (type === 'apikey') {
            profile.value = {
                key: inputs.apiKeyKey.value.trim(),
                value: inputs.apiKeyValue.value.trim(),
                loc: inputs.apiKeyLoc.value
            };
        }

        saveProfiles();
        updateAuthButtonState();
        authModal.style.display = 'none';
    });

    // "Logout" just clears the current profile's values
    authLogoutBtn.addEventListener('click', () => {
        const profile = profiles.find(p => p.id === currentProfileId);
        if (profile) {
            profile.value = ''; // Clear value
            saveProfiles();
            loadProfileToUI(currentProfileId);
            updateAuthButtonState();
        }
        authModal.style.display = 'none';
    });

    function updateAuthButtonState() {
        const btn = document.querySelector('.btn-authorize');
        if (!btn) return;

        const profile = profiles.find(p => p.id === currentProfileId);
        const hasAuth = profile && (
            (profile.type === 'bearer' && profile.value) ||
            (profile.type === 'basic' && profile.value?.user) ||
            (profile.type === 'apikey' && profile.value?.key)
        );

        if (hasAuth) {
            btn.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                ${profile.name} (Active)
            `;
            btn.style.background = 'var(--post-color)';
            btn.style.color = 'white';
            authLogoutBtn.style.display = 'block';
            authLogoutBtn.textContent = 'Clear Credentials';
        } else {
            btn.innerHTML = `
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                Authorize
            `;
            btn.style.background = 'white';
            btn.style.color = 'var(--post-color)';
            authLogoutBtn.style.display = 'none';
        }
    }

    try {
        if (!options.docs && !options.url) {
            throw new Error('No docs or url provided');
        }
        if (options.url && !options.docs) {
            if (!options.url.includes("http")) {
                options.url = window.location.origin + options.url;
            }
            const response = await fetch(options.url);
            options.docs = await response.json();
        }
        if (!options.docs) {
            throw new Error('No docs provided');
        }
        renderUI(options.docs);
        renderProfiles();
        updateAuthButtonState();
    } catch (error) {
        console.error('Error loading API definition:', error);
        ui.innerHTML = `<div class="error">Failed to load API definition: ${error.message}</div>`;
    }

    function renderUI(data) {
        ui.innerHTML = '';
        renderInfo(data.info);
        renderServers(data.servers);
        renderPaths(data.paths, data.tags);
    }

    function renderInfo(info) {
        if (!info) return;
        const div = document.createElement('div');
        div.className = 'info-container';
        div.innerHTML = `
            <div class="info-title">
                ${info.title}
                <span class="info-version">${info.version}</span>
            </div>
        `;
        ui.appendChild(div);
    }

    function renderServers(servers) {
        if (!servers || servers.length === 0) return;
        // Render into sticky header
        serverContainer.innerHTML = `
            <select class="servers-select" id="server-select">
                ${servers.map(s => `<option value="${s.url}">${s.url} ${s.description ? `- ${s.description}` : ''}</option>`).join('')}
            </select>
        `;
    }

    function renderPaths(paths, tags = []) {
        // Group paths by tags
        const taggedOps = {};

        // Initialize with defined tags
        tags.forEach(t => {
            taggedOps[t.name] = { ...t, operations: [] };
        });
        // Default tag
        taggedOps['default'] = { name: 'default', description: 'Default operations', operations: [] };

        Object.entries(paths).forEach(([path, methods]) => {
            Object.entries(methods).forEach(([method, op]) => {
                if (method === 'parameters' || method === 'summary' || method === 'description') return;

                const opTag = op.tags && op.tags.length > 0 ? op.tags[0] : 'default';
                if (!taggedOps[opTag]) {
                    taggedOps[opTag] = { name: opTag, operations: [] };
                }

                taggedOps[opTag].operations.push({
                    method,
                    path,
                    ...op
                });
            });
        });

        // Render Groups
        Object.values(taggedOps).forEach(tag => {
            if (tag.operations.length === 0) return;

            const section = document.createElement('div');
            section.className = 'op-block-tag-section';

            const header = document.createElement('div');
            header.className = 'op-block-tag';
            header.innerHTML = `
                <div>
                    <h3>${tag.name}</h3>
                    <p>${tag.description || ''}</p>
                </div>
            `;
            header.addEventListener('click', () => {
                // Toggle visibility of operations in this tag
                const siblings = header.nextElementSibling;
                siblings.style.display = siblings.style.display === 'none' ? 'block' : 'none';
            });

            const opsContainer = document.createElement('div');
            tag.operations.forEach(op => {
                opsContainer.appendChild(createOperationCard(op));
            });

            section.appendChild(header);
            section.appendChild(opsContainer);
            ui.appendChild(section);
        });
    }

    function createOperationCard(op) {
        const card = document.createElement('div');
        card.className = `op-block ${op.method}`;
        const uniqueId = `${op.method}-${op.path}`;

        // Build Auth Options for this request
        const authOptions = [
            { value: 'default', label: 'Default (Global)' },
            { value: 'none', label: 'No Auth' },
            ...profiles.map(p => ({ value: p.id, label: p.name }))
        ];

        card.innerHTML = `
            <div class="op-block-summary">
                <span class="op-block-summary-method">${op.method}</span>
                <span class="op-block-summary-path">${op.path}</span>
                <span class="op-block-summary-description">${op.summary || ''}</span>
            </div>
            <div class="op-block-body">
                <div class="op-controls">
                    <div class="op-auth-select-wrapper">
                        <label>Auth:</label>
                        <select class="op-auth-select">
                            ${authOptions.map(o => `<option value="${o.value}">${o.label}</option>`).join('')}
                        </select>
                    </div>
                    <button class="btn-open-tab" onclick="openInTab('${op.method}', '${op.path}')">Open in Runner</button>
                </div>

                <div class="op-section-header">Parameters</div>
                <div class="parameters-container">
                    ${renderParameters(op.parameters)}
                </div>
                
                ${op.requestBody ? renderRequestBody(op.requestBody) : ''}

                <div class="op-actions">
                    <button class="btn-execute" onclick="executeRequest('${op.method}', '${op.path}', this)">Send Request</button>
                </div>

                <div class="responses-container">
                    <div class="op-section-header">Responses</div>
                    <table class="responses-table">
                        <tbody>
                            ${Object.entries(op.responses).map(([status, res]) => {
            const schema = res.content && res.content['application/json'] && res.content['application/json'].schema;
            return `
                                <tr>
                                    <td class="response-col-status">${status}</td>
                                    <td class="response-col-desc">
                                        <div class="response-desc-text">${res.description || ''}</div>
                                        ${schema ? `
                                            <details class="response-schema-details">
                                                <summary class="response-schema-summary">
                                                    Show Schema
                                                    <svg class="schema-icon" viewBox="0 0 24 24" width="16" height="16">
                                                        <polyline points="9 18 15 12 9 6"></polyline>
                                                    </svg>
                                                </summary>
                                                <div class="response-schema-content">
                                                    <div class="schema-viewer">
                                                        ${renderSchema(schema)}
                                                    </div>
                                                </div>
                                            </details>
                                        ` : ''}
                                    </td>
                                </tr>
                            `;
        }).join('')}
                        </tbody>
                    </table>
                </div>
                <div class="execution-result" style="display:none;">
                    <div class="op-section-header">Server Response</div>
                    <pre class="response-body">Waiting...</pre>
                </div>
            </div>
        `;

        card.querySelector('.op-block-summary').addEventListener('click', () => {
            card.classList.toggle('is-open');
        });

        return card;
    }

    function renderParameters(params) {
        if (!params || params.length === 0) return '<p style="color: var(--text-secondary); font-size: 0.9rem;">No parameters</p>';

        return `
            <table class="parameters-table">
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>Description</th>
                    </tr>
                </thead>
                <tbody>
                    ${params.map(p => `
                        <tr data-param-name="${p.name}" data-param-in="${p.in}">
                            <td>
                                <div class="parameter-name">${p.name} <span class="parameter-required">${p.required ? '*' : ''}</span></div>
                                <div class="parameter-in">(${p.in})</div>
                            </td>
                            <td>
                                <p style="margin-bottom: 0.5rem;">${p.description || ''}</p>
                                <input type="text" class="parameter-input" placeholder="${p.schema?.type || ''}">
                            </td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    }

    function renderRequestBody(body) {
        const content = body.content['application/json'];
        if (!content) return '';

        return `
            <div class="op-section-header">
                Request Body <span class="parameter-required">${body.required ? '*' : ''}</span>
                <div class="body-view-toggle">
                    <button class="btn-view-toggle active" onclick="toggleBodyView(this, 'example')">Example</button>
                    <button class="btn-view-toggle" onclick="toggleBodyView(this, 'schema')">Schema</button>
                </div>
            </div>
            <div class="request-body-container">
                <div class="body-view-content view-example" style="display: block;">
                    <textarea class="parameter-input body-input" rows="8" style="font-family: var(--font-mono);">${JSON.stringify(generateExample(content.schema), null, 2)}</textarea>
                </div>
                <div class="body-view-content view-schema" style="display: none;">
                    <div class="schema-viewer">
                        ${renderSchema(content.schema)}
                    </div>
                </div>
            </div>
        `;
    }

    window.toggleBodyView = (btn, view) => {
        const container = btn.closest('.op-block-body');
        const toggleBtns = container.querySelectorAll('.btn-view-toggle');
        const views = container.querySelectorAll('.body-view-content');

        toggleBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');

        views.forEach(v => {
            if (v.classList.contains(`view-${view}`)) {
                v.style.display = 'block';
            } else {
                v.style.display = 'none';
            }
        });
    };

    function renderSchema(schema, level = 0) {
        if (!schema) return '';

        // Handle References
        if (schema.$ref) {
            const refName = schema.$ref.split('/').pop();
            // Resolve the ref
            let resolvedSchema = null;
            try {
                // Assuming #/components/schemas/RefName format
                const refPath = schema.$ref.replace('#/', '').split('/');
                let current = options.docs;
                for (const part of refPath) {
                    current = current[part];
                }
                resolvedSchema = current;
            } catch (e) {
                console.warn('Failed to resolve ref:', schema.$ref);
            }

            if (resolvedSchema) {
                const indent = level * 20;
                // Use <details> for native expand/collapse
                return `
                    <div class="schema-row" style="margin-left: ${indent}px">
                        <details class="schema-ref-details">
                            <summary class="schema-ref-summary">
                                <svg class="schema-icon" viewBox="0 0 24 24" width="14" height="14">
                                    <polyline points="9 18 15 12 9 6"></polyline>
                                </svg>
                                <span class="schema-ref-name">${refName}</span>
                                <span class="schema-ref-type">${resolvedSchema.type || 'object'}</span>
                            </summary>
                            <div class="schema-ref-content">
                                ${renderSchema(resolvedSchema, level + 1)}
                            </div>
                        </details>
                    </div>
                `;
            }

            return `<div class="schema-row" style="margin-left: ${level * 20}px">
                <span class="schema-ref">${refName}</span> <span class="schema-desc">(unresolved)</span>
            </div>`;
        }

        let html = '';
        const indent = level * 20;

        if (schema.type === 'object' || schema.properties) {
            html += `<div class="schema-object">`;
            if (schema.properties) {
                Object.entries(schema.properties).forEach(([key, prop]) => {
                    const isRequired = schema.required && schema.required.includes(key);
                    html += `
                        <div class="schema-row" style="margin-left: ${indent}px">
                            <span class="schema-key">${key}</span>
                            ${isRequired ? '<span class="schema-required">*</span>' : ''}
                            <span class="schema-type">${prop.type || 'object'}</span>
                            ${prop.description ? `<span class="schema-desc">- ${prop.description}</span>` : ''}
                        </div>
                    `;
                    if (prop.type === 'object' || prop.properties || prop.items || prop.$ref) {
                        html += renderSchema(prop, level + 1);
                    }
                });
            }
            html += `</div>`;
        } else if (schema.type === 'array') {
            html += `
                <div class="schema-row" style="margin-left: ${indent}px">
                    <span class="schema-type">array of:</span>
                </div>
            `;
            html += renderSchema(schema.items, level + 1);
        } else {
            // Primitive types are handled in the parent loop for properties.
            // But if the root schema passed here is a primitive (e.g. array of strings), we might need to handle it?
            // The recursive call for array items will hit this.
            if (level > 0 && !schema.properties && !schema.items && !schema.$ref) {
                // It's a primitive leaf, already rendered by parent?
                // No, if it's an array item, the parent just said "array of:", so we need to render the item type.
                // But renderSchema is usually called for the *value* of a property.
                // If it's an array item, we want to show its type.
                // Let's just return empty for primitives as they are usually rendered inline by the parent
                // UNLESS it is a root level primitive or array item.
                // For array items:
                // html += `<div class="schema-row" style="margin-left: ${indent}px"><span class="schema-type">${schema.type}</span></div>`;
            }
        }

        return html;
    }

    // Simple example generator
    function generateExample(schema) {
        if (schema.$ref) {
            const refName = schema.$ref.split('/').pop();
            return { "$ref": refName };
        }
        if (schema.type === 'object') {
            const obj = {};
            if (schema.properties) {
                Object.entries(schema.properties).forEach(([k, v]) => {
                    obj[k] = generateExample(v);
                });
            }
            return obj;
        }
        if (schema.type === 'array') {
            return [generateExample(schema.items)];
        }
        if (schema.type === 'string') return "string";
        if (schema.type === 'integer') return 0;
        if (schema.type === 'boolean') return true;
        return null;
    }

    // Helper for simple markdown rendering (very basic)
    function marked(text) {
        return text
            .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
            .replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank">$1</a>')
            .replace(/\n/g, '<br>');
    }

    // Global functions for interaction


    window.executeRequest = async (method, path, btn) => {
        const body = btn.closest('.op-block-body');
        const resultDiv = body.querySelector('.execution-result');
        const resultPre = resultDiv.querySelector('.response-body');
        const serverUrl = document.getElementById('server-select').value;

        resultDiv.style.display = 'block';
        resultPre.textContent = 'Loading...';

        // Collect params
        let finalUrl = serverUrl + path;
        const queryParams = new URLSearchParams();
        const headers = {};

        // Determine Auth
        const authMode = authSelect.value;
        let profileToUse = null;

        if (authMode === 'default') {
            profileToUse = profiles.find(p => p.id === currentProfileId);
        } else if (authMode !== 'none') {
            profileToUse = profiles.find(p => p.id === authMode);
        }

        // Apply Auth
        if (profileToUse && profileToUse.value) {
            if (profileToUse.type === 'bearer') {
                headers['Authorization'] = `Bearer ${profileToUse.value}`;
            } else if (profileToUse.type === 'basic') {
                const { user, pass } = profileToUse.value;
                if (user) {
                    const token = btoa(`${user}:${pass}`);
                    headers['Authorization'] = `Basic ${token}`;
                }
            } else if (profileToUse.type === 'apikey') {
                const { key, value, loc } = profileToUse.value;
                if (key && value) {
                    if (loc === 'header') {
                        headers[key] = value;
                    } else if (loc === 'query') {
                        queryParams.append(key, value);
                    }
                }
            }
        }

        body.querySelectorAll('tr[data-param-in]').forEach(row => {
            const name = row.dataset.paramName;
            const type = row.dataset.paramIn;
            const val = row.querySelector('input').value;

            if (!val) return;

            if (type === 'path') {
                finalUrl = finalUrl.replace(`{${name}}`, val);
            } else if (type === 'query') {
                queryParams.append(name, val);
            } else if (type === 'header') {
                headers[name] = val;
            }
        });

        if (queryParams.toString()) {
            finalUrl += '?' + queryParams.toString();
        }

        const options = {
            method: method.toUpperCase(),
            headers: {
                'Content-Type': 'application/json',
                ...headers
            }
        };

        const bodyInput = body.querySelector('.body-input');
        if (bodyInput && bodyInput.value) {
            options.body = bodyInput.value;
        }

        try {
            const res = await fetch(finalUrl, options);
            const data = await res.json().catch(() => null) || await res.text();

            resultPre.textContent = JSON.stringify(data, null, 2);
            // Add status code visual
            const statusLine = document.createElement('div');
            statusLine.style.marginBottom = '10px';
            const statusColor = res.ok ? 'var(--post-color)' : 'var(--delete-color)';
            statusLine.innerHTML = `<strong style="color: ${statusColor}">Status: ${res.status} ${res.statusText}</strong>`;

            // Clear previous status if any
            const prevStatus = resultDiv.querySelector('div');
            if (prevStatus && prevStatus !== resultPre.previousElementSibling) {
                prevStatus.remove();
            }

            resultDiv.insertBefore(statusLine, resultPre);

        } catch (err) {
            resultPre.textContent = 'Error: ' + err.message;
        }
    };

    // Runner State
    const runnerSessions = {}; // Map: "METHOD:PATH" -> { tabs: [], activeTabId: null, baseRequest: {} }
    let activeSessionKey = null;

    // Runner Elements
    const runnerModal = document.getElementById('runner-modal');
    const runnerTabsContainer = document.getElementById('runner-tabs-container');
    const runnerTabsList = document.getElementById('runner-tabs');
    const runnerNewTabBtn = document.getElementById('runner-new-tab-btn');
    const runnerCloseBtn = document.querySelector('.runner-close');
    const runnerScrollLeft = document.getElementById('runner-scroll-left');
    const runnerScrollRight = document.getElementById('runner-scroll-right');
    const runnerEmptyState = document.getElementById('runner-empty-state');
    const runnerWorkspace = document.getElementById('runner-workspace');

    // Workspace Elements
    // const runnerMethod = document.getElementById('runner-method'); // Removed
    const runnerUrl = document.getElementById('runner-url');
    const runnerSendBtn = document.getElementById('runner-send-btn');
    const runnerPaneTabs = document.querySelectorAll('.runner-pane-tab');
    const runnerPanes = document.querySelectorAll('.runner-pane');

    // Pane Inputs
    const runnerParamsContainer = document.getElementById('runner-params-container');
    // const runnerAuthType = document.getElementById('runner-auth-type'); // Replaced by custom dropdown
    const runnerAuthDropdown = document.getElementById('runner-auth-dropdown');
    const runnerAuthSelected = document.getElementById('runner-auth-selected');
    const runnerAuthOptions = document.getElementById('runner-auth-options');
    const runnerAuthInputs = document.getElementById('runner-auth-inputs');
    const runnerHeadersContainer = document.getElementById('runner-headers-container');
    const runnerAddHeaderBtn = document.getElementById('runner-add-header-btn');
    // const runnerContentType = document.getElementById('runner-content-type'); // Removed
    const runnerBodyInput = document.getElementById('runner-body-input');

    // Response Elements
    const runnerStatus = document.getElementById('runner-status');
    const runnerTime = document.getElementById('runner-time');
    const runnerSize = document.getElementById('runner-size');
    const runnerResponsePreview = document.getElementById('runner-response-preview');

    // Runner Event Listeners
    runnerCloseBtn.addEventListener('click', () => {
        runnerModal.style.display = 'none';
        document.body.classList.remove('no-scroll');
        activeSessionKey = null;
    });

    // Scroll Buttons
    runnerScrollLeft.addEventListener('click', () => {
        runnerTabsContainer.scrollBy({ left: -200, behavior: 'smooth' });
    });

    runnerScrollRight.addEventListener('click', () => {
        runnerTabsContainer.scrollBy({ left: 200, behavior: 'smooth' });
    });

    runnerTabsContainer.addEventListener('scroll', checkScrollButtons);
    window.addEventListener('resize', checkScrollButtons);

    function checkScrollButtons() {
        const { scrollLeft, scrollWidth, clientWidth } = runnerTabsContainer;
        if (scrollLeft > 0) runnerScrollLeft.classList.remove('hidden');
        else runnerScrollLeft.classList.add('hidden');

        if (scrollLeft + clientWidth < scrollWidth - 1) runnerScrollRight.classList.remove('hidden');
        else runnerScrollRight.classList.add('hidden');
    }

    runnerPaneTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            runnerPaneTabs.forEach(t => t.classList.remove('active'));
            runnerPanes.forEach(p => p.classList.remove('active'));
            tab.classList.add('active');
            document.getElementById(`pane-${tab.dataset.pane}`).classList.add('active');
        });
    });

    runnerSendBtn.addEventListener('click', executeRunnerRequest);
    // runnerAddHeaderBtn.addEventListener('click', () => addHeaderRow()); // Removed

    // Input Change Listeners (Sync to State)
    [runnerUrl, runnerBodyInput].forEach(el => {
        if (!el) return;
        el.addEventListener('input', () => {
            updateActiveTabState();
        });
    });
    initAuthDropdown();
    initRawTypeDropdown();
    initCodeEditor();


    // Auth Dropdown Logic
    function initAuthDropdown() {
        runnerAuthOptions.innerHTML = '';

        // Standard Options
        const standardOptions = [
            { value: 'inherit', label: 'Inherit from Profile' },
            { value: 'none', label: 'No Auth' },
            { value: 'bearer', label: 'Bearer Token' },
            { value: 'basic', label: 'Basic Auth' },
            { value: 'apikey', label: 'API Key' }
        ];

        standardOptions.forEach(opt => {
            const div = document.createElement('div');
            div.className = 'dropdown-option';
            div.textContent = opt.label;
            div.onclick = (e) => {
                e.stopPropagation();
                selectAuthType(opt.value, opt.label);
                runnerAuthDropdown.classList.remove('open');
            };
            runnerAuthOptions.appendChild(div);
        });

        // Global Profiles Separator
        if (profiles.length > 0) {
            const separator = document.createElement('div');
            separator.className = 'auth-group-header';
            separator.textContent = 'Global Profiles';
            runnerAuthOptions.appendChild(separator);

            profiles.forEach(p => {
                const div = document.createElement('div');
                div.className = 'dropdown-option';
                div.textContent = p.name;
                div.onclick = (e) => {
                    e.stopPropagation();
                    // When selecting a profile directly, we treat it as "inherit" but specific? 
                    // Or maybe we just copy the profile's settings?
                    // The user said: "support options to select 'runner-auth-type' global profiles configured"
                    // Let's treat it as a specific profile override or just applying that profile.
                    // For now, let's say it sets authType to the profile ID.
                    selectAuthType(p.id, p.name);
                    runnerAuthDropdown.classList.remove('open');
                };
                runnerAuthOptions.appendChild(div);
            });
        }
    }

    runnerAuthDropdown.addEventListener('click', () => {
        initAuthDropdown(); // Re-render to catch profile changes
        runnerAuthDropdown.classList.toggle('open');
    });

    document.addEventListener('click', (e) => {
        if (!runnerAuthDropdown.contains(e.target)) {
            runnerAuthDropdown.classList.remove('open');
        }
    });

    function selectAuthType(value, label) {
        runnerAuthSelected.textContent = label;
        runnerAuthSelected.dataset.value = value;
        updateActiveTabState();
        renderRunnerAuthInputs();
    }

    function updateActiveTabState() {
        if (!activeSessionKey || !runnerSessions[activeSessionKey]) return;
        const session = runnerSessions[activeSessionKey];
        const tab = session.tabs.find(t => t.id === session.activeTabId);
        if (!tab) return;

        // tab.method is updated by dropdown logic
        // tab.method is updated by dropdown logic
        tab.url = runnerUrl.value;
        tab.authType = runnerAuthSelected.dataset.value || 'inherit';
        // tab.contentType = runnerContentType.value; // Removed
        if (runnerBodyInput) tab.body = runnerBodyInput.value;

        // Update Tab Title & Color
        const tabEl = document.querySelector(`.runner-tab[data-id="${session.activeTabId}"]`);
        if (tabEl) {
            const methodSpan = tabEl.querySelector('.runner-tab-method');
            methodSpan.textContent = tab.method;
            methodSpan.style.color = `var(--${tab.method.toLowerCase()}-color)`;

            // Only update name if not custom
            if (!tab.customName) {
                tabEl.querySelector('.runner-tab-name').textContent = tab.url || 'Untitled Request';
            }
        }
    }

    // Global: Open in Tab (Now Open Workspace)
    window.openInTab = (method, path) => {
        const key = `${method.toUpperCase()}:${path}`;
        activeSessionKey = key;

        if (!runnerSessions[key]) {
            const serverUrl = document.getElementById('server-select').value;
            const fullUrl = serverUrl + path;

            let operation = null;
            for (const [p, methods] of Object.entries(options.docs.paths)) {
                if (p === path && methods[method.toLowerCase()]) {
                    operation = methods[method.toLowerCase()];
                    break;
                }
            }

            // Initialize params with enabled flag
            const initialParams = (operation && operation.parameters) ?
                operation.parameters.map(p => ({ ...p, enabled: true, value: '' })) : [];

            const baseRequest = {
                method: method.toUpperCase(),
                url: fullUrl,
                params: initialParams,
                headers: [],
                authType: 'inherit',
                authData: {},
                contentType: 'application/json', // Legacy, kept for compatibility if needed, but bodyType rules now
                bodyType: 'none',
                body: '', // Raw content
                bodyFormData: [],
                bodyUrlEncoded: [],
                bodyBinary: null,
                rawType: 'application/json',
                response: null,
                customName: null
            };

            if (operation && operation.requestBody) {
                const content = operation.requestBody.content['application/json'];
                if (content && content.schema) {
                    baseRequest.body = JSON.stringify(generateExample(content.schema), null, 2);
                }
            }

            const initialTab = JSON.parse(JSON.stringify(baseRequest));
            initialTab.id = 'tab_' + Date.now();

            runnerSessions[key] = {
                tabs: [initialTab],
                activeTabId: initialTab.id,
                baseRequest: baseRequest
            };
        }

        renderRunnerTabs();
        const session = runnerSessions[key];
        loadTabToUI(session.tabs.find(t => t.id === session.activeTabId));

        runnerModal.style.display = 'block';
        document.body.classList.add('no-scroll');

        setTimeout(() => {
            runnerTabsContainer.scrollLeft = runnerTabsContainer.scrollWidth;
            checkScrollButtons();
        }, 0);
    };

    function createNewTab() {
        if (!activeSessionKey || !runnerSessions[activeSessionKey]) return;
        const session = runnerSessions[activeSessionKey];

        const newTab = JSON.parse(JSON.stringify(session.baseRequest));
        newTab.id = 'tab_' + Date.now();
        newTab.customName = null;

        session.tabs.push(newTab);
        session.activeTabId = newTab.id;

        renderRunnerTabs();
        loadTabToUI(newTab);

        setTimeout(() => {
            runnerTabsContainer.scrollLeft = runnerTabsContainer.scrollWidth;
            checkScrollButtons();
        }, 0);
    }

    window.closeTab = (e, id) => {
        e.stopPropagation();
        if (!activeSessionKey || !runnerSessions[activeSessionKey]) return;
        const session = runnerSessions[activeSessionKey];

        session.tabs = session.tabs.filter(t => t.id !== id);

        if (session.activeTabId === id) {
            session.activeTabId = session.tabs.length > 0 ? session.tabs[session.tabs.length - 1].id : null;
        }

        renderRunnerTabs();
        if (session.activeTabId) {
            loadTabToUI(session.tabs.find(t => t.id === session.activeTabId));
        } else {
            runnerWorkspace.style.display = 'none';
            runnerEmptyState.style.display = 'flex';
        }
    };

    // --- Custom Dropdown Logic ---
    const methods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];
    const dropdown = document.getElementById('runner-method-dropdown');
    const selected = document.getElementById('runner-method-selected');
    const optionsContainer = document.getElementById('runner-method-options');

    // Initialize Options
    methods.forEach(m => {
        const div = document.createElement('div');
        div.className = `dropdown-option method-${m.toLowerCase()}`;
        div.textContent = m;
        div.onclick = (e) => {
            e.stopPropagation();
            selectMethod(m);
            dropdown.classList.remove('open');
        };
        optionsContainer.appendChild(div);
    });

    // Toggle Dropdown
    dropdown.addEventListener('click', () => {
        dropdown.classList.toggle('open');
    });

    // Close on outside click
    document.addEventListener('click', (e) => {
        if (!dropdown.contains(e.target)) {
            dropdown.classList.remove('open');
        }
    });

    function selectMethod(method) {
        selected.textContent = method;
        selected.className = `dropdown-selected method-${method.toLowerCase()}`;

        // Update Active Tab State
        if (activeSessionKey && runnerSessions[activeSessionKey]) {
            const session = runnerSessions[activeSessionKey];
            const tab = session.tabs.find(t => t.id === session.activeTabId);
            if (tab) {
                tab.method = method;
                renderRunnerTabs(); // Update tab color
            }
        }
    }

    function renderRunnerTabs() {
        if (!activeSessionKey || !runnerSessions[activeSessionKey]) return;
        const session = runnerSessions[activeSessionKey];

        const tabsHtml = session.tabs.map(tab => `
            <div class="runner-tab ${tab.id === session.activeTabId ? 'active' : ''}" data-id="${tab.id}" onclick="switchTab('${tab.id}')">
                <span class="runner-tab-method" style="color: var(--${tab.method.toLowerCase()}-color)">${tab.method}</span>
                <span class="runner-tab-name" title="Double-click to rename">${tab.customName || tab.url || 'Untitled Request'}</span>
                <span class="runner-tab-edit" title="Rename">✎</span>
                <span class="runner-tab-close" onclick="closeTab(event, '${tab.id}')">&times;</span>
            </div>
        `).join('');

        runnerTabsList.innerHTML = tabsHtml + `<button id="runner-new-tab-btn-dynamic" class="runner-new-tab">+</button>`;

        document.getElementById('runner-new-tab-btn-dynamic').addEventListener('click', createNewTab);

        runnerTabsList.querySelectorAll('.runner-tab').forEach(el => {
            el.onclick = (e) => {
                if (!e.target.classList.contains('runner-tab-close') &&
                    !e.target.classList.contains('runner-tab-rename-input') &&
                    !e.target.classList.contains('runner-tab-edit')) {
                    switchTab(el.dataset.id);
                }
            };
            el.querySelector('.runner-tab-close').onclick = (e) => closeTab(e, el.dataset.id);

            // Rename Logic (Double Click OR Edit Icon)
            const nameSpan = el.querySelector('.runner-tab-name');
            const editIcon = el.querySelector('.runner-tab-edit');

            const startRename = (e) => {
                e.stopPropagation();
                const currentName = nameSpan.textContent;
                const input = document.createElement('input');
                input.type = 'text';
                input.value = currentName;
                input.className = 'runner-tab-rename-input';

                nameSpan.innerHTML = '';
                nameSpan.appendChild(input);
                input.focus();

                const saveName = () => {
                    const newName = input.value.trim();
                    const tab = session.tabs.find(t => t.id === el.dataset.id);
                    if (tab) {
                        tab.customName = newName || null;
                        renderRunnerTabs();
                    }
                };

                input.addEventListener('blur', saveName);
                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        saveName();
                    }
                });
                input.addEventListener('click', (e) => e.stopPropagation());
            };

            nameSpan.addEventListener('dblclick', startRename);
            editIcon.addEventListener('click', startRename);
        });

        checkScrollButtons();
    }

    window.switchTab = (id) => {
        if (!activeSessionKey || !runnerSessions[activeSessionKey]) return;
        const session = runnerSessions[activeSessionKey];

        session.activeTabId = id;
        renderRunnerTabs();
        loadTabToUI(session.tabs.find(t => t.id === id));
    };

    function loadTabToUI(tab) {
        if (!tab) return;
        runnerWorkspace.style.display = 'flex';
        runnerEmptyState.style.display = 'none';

        // Update Dropdown
        selected.textContent = tab.method;
        selected.className = `dropdown-selected method-${tab.method.toLowerCase()}`;

        runnerUrl.value = tab.url;

        // Set Auth Dropdown
        const authValue = tab.authType || 'inherit';
        let authLabel = 'Inherit from Profile';

        // Check if it's a standard type
        const standardLabels = {
            'inherit': 'Inherit from Profile',
            'none': 'No Auth',
            'bearer': 'Bearer Token',
            'basic': 'Basic Auth',
            'apikey': 'API Key'
        };

        if (standardLabels[authValue]) {
            authLabel = standardLabels[authValue];
        } else {
            // Check if it's a profile ID
            const profile = profiles.find(p => p.id === authValue);
            if (profile) {
                authLabel = profile.name;
            } else {
                // Fallback
                authLabel = authValue;
            }
        }

        runnerAuthSelected.textContent = authLabel;
        runnerAuthSelected.dataset.value = authValue;
        runnerAuthSelected.textContent = authLabel;
        runnerAuthSelected.dataset.value = authValue;

        // Body UI
        if (!tab.bodyType) tab.bodyType = 'none';
        if (!tab.bodyFormData) tab.bodyFormData = [];
        if (!tab.bodyUrlEncoded) tab.bodyUrlEncoded = [];
        if (!tab.rawType) tab.rawType = 'application/json';

        renderBodyUI(tab);

        // Ensure params have enabled flag and value
        if (!tab.params) tab.params = [];
        tab.params.forEach(p => {
            if (p.enabled === undefined) p.enabled = true;
            if (p.value === undefined) p.value = '';
        });

        // Initial Sync: URL -> Params (to capture any URL changes that happened outside)
        syncUrlToParams(tab, false); // Don't re-render yet

        renderParamsUI(tab);
        renderRunnerAuthInputs();
        renderHeadersUI(tab);

        if (tab.response) {
            renderResponseUI(tab.response);
        } else {
            runnerStatus.textContent = '';
            runnerTime.textContent = '';
            runnerSize.textContent = '';
            runnerResponsePreview.textContent = 'Hit Send to get a response';
        }
    }

    // --- Two-Way Binding Logic ---

    function syncUrlToParams(tab, shouldRender = true) {
        const url = tab.url;
        if (!url) return;

        try {
            // 1. Parse Path Variables
            // Support both {id} and :id
            const pathVars = [];
            const pathRegex = /[:{]([^}/]+)}?/g;
            let match;
            while ((match = pathRegex.exec(url)) !== null) {
                pathVars.push(match[1]);
            }

            // Add new path vars
            pathVars.forEach(name => {
                if (!tab.params.find(p => p.name === name && p.in === 'path')) {
                    tab.params.push({ name, in: 'path', value: '', enabled: true });
                }
            });
            // Remove path vars not in URL
            tab.params = tab.params.filter(p => {
                if (p.in === 'path') return pathVars.includes(p.name);
                return true;
            });

            // 2. Parse Query Params
            const [base, queryString] = url.split('?');
            const foundParams = [];

            if (queryString) {
                const searchParams = new URLSearchParams(queryString);
                searchParams.forEach((value, key) => {
                    // Find an existing param that matches key, is query, and hasn't been "claimed" yet
                    let existing = tab.params.find(p => p.name === key && p.in === 'query' && !foundParams.includes(p));

                    if (existing) {
                        existing.value = value;
                        existing.enabled = true;
                        foundParams.push(existing);
                    } else {
                        const newParam = { name: key, in: 'query', value: value, enabled: true };
                        tab.params.push(newParam);
                        foundParams.push(newParam);
                    }
                });
            }

            // Remove enabled query params that were NOT found in URL
            // (If disabled, we keep them as they wouldn't be in URL anyway)
            tab.params = tab.params.filter(p => {
                if (p.in === 'query') {
                    if (foundParams.includes(p)) return true;
                    if (!p.enabled) return true;
                    return false; // Enabled but missing from URL -> Deleted
                }
                return true;
            });

        } catch (e) {
            console.error("Error parsing URL", e);
        }

        if (shouldRender) renderParamsUI(tab);
    }

    function syncParamsToUrl(tab) {
        let url = tab.url.split('?')[0]; // Base URL

        // Path variables don't change the URL structure, they just exist as placeholders.
        // So we don't modify the base URL based on values here, unless we want to *replace* placeholders?
        // No, Postman keeps placeholders in the URL bar.

        // Query Params
        const queryParams = new URLSearchParams();
        tab.params.filter(p => p.in === 'query' && p.enabled).forEach(p => {
            if (p.name) queryParams.append(p.name, p.value);
        });

        const qs = queryParams.toString();
        if (qs) {
            url += '?' + qs;
        }

        tab.url = url;
        runnerUrl.value = url;
        updateActiveTabState(); // Save to state
    }

    function renderParamsUI(tab) {
        runnerParamsContainer.innerHTML = '';

        // Path Section
        const pathParams = tab.params.filter(p => p.in === 'path');
        const pathSection = document.createElement('div');
        pathSection.className = 'runner-params-section';
        pathSection.innerHTML = `<div class="runner-params-section-title">Path Variables</div>`;

        if (pathParams.length > 0) {
            pathParams.forEach((p, idx) => {
                const row = createParamRow(p, idx, true, tab); // Path params always enabled/required usually
                pathSection.appendChild(row);
            });
        } else {
            pathSection.innerHTML += '<p style="color:#888; font-size:0.85rem; padding-left:4px;">No path variables</p>';
        }
        runnerParamsContainer.appendChild(pathSection);

        // Query Section
        const queryParams = tab.params.filter(p => p.in === 'query');
        const querySection = document.createElement('div');
        querySection.className = 'runner-params-section';
        querySection.innerHTML = `<div class="runner-params-section-title">Query Parameters</div>`;

        queryParams.forEach((p, idx) => {
            const row = createParamRow(p, idx, false, tab);
            querySection.appendChild(row);
        });

        // Empty row for new query param
        const emptyRow = document.createElement('div');
        emptyRow.className = 'kv-row';
        emptyRow.innerHTML = `
            <input type="checkbox" class="kv-checkbox" disabled>
            <input type="text" class="kv-input query-param-key-new" placeholder="Key">
            <input type="text" class="kv-input query-param-val-new" placeholder="Value">
            <button class="kv-delete-btn" disabled>&times;</button>
        `;
        querySection.appendChild(emptyRow);
        runnerParamsContainer.appendChild(querySection);

        // Event Delegation for Inputs
        runnerParamsContainer.oninput = (e) => {
            const target = e.target;
            // Handle New Row
            if (target.classList.contains('query-param-key-new') || target.classList.contains('query-param-val-new')) {
                const row = target.closest('.kv-row');
                const key = row.querySelector('.query-param-key-new').value;
                const val = row.querySelector('.query-param-val-new').value;
                const isKey = target.classList.contains('query-param-key-new');

                if (key || val) {
                    // Add new param
                    tab.params.push({ name: key, value: val, in: 'query', enabled: true });

                    renderParamsUI(tab);

                    // Restore Focus to the newly created row (last param)
                    const newIndex = tab.params.length - 1;
                    const type = isKey ? 'key' : 'value';
                    const newInput = runnerParamsContainer.querySelector(`.kv-input[data-index="${newIndex}"][data-type="${type}"]`);
                    if (newInput) {
                        newInput.focus();
                        // Move cursor to end
                        newInput.setSelectionRange(newInput.value.length, newInput.value.length);
                    }

                    syncParamsToUrl(tab);
                }
                return;
            }

            // Handle Existing Inputs
            if (target.classList.contains('kv-input')) {
                const name = target.dataset.name; // Original name
                const type = target.dataset.type; // 'key' or 'value'
                const paramIn = target.dataset.in;

                // Find param (using index might be safer if names duplicate, but let's use object ref if possible? 
                // We can't pass obj ref to DOM easily. Let's use index in dataset)
                const index = parseInt(target.dataset.index);
                // We need to find the param in the *original* array, not the filtered ones.
                // Actually, let's store the index of the param in the main tab.params array.

                const param = tab.params[index];
                if (param) {
                    if (type === 'key') param.name = target.value;
                    else param.value = target.value;

                    if (param.in === 'query') syncParamsToUrl(tab);
                }
            }
        };

        // Checkbox Toggle
        runnerParamsContainer.onclick = (e) => {
            if (e.target.classList.contains('kv-checkbox')) {
                const index = parseInt(e.target.dataset.index);
                const param = tab.params[index];
                if (param) {
                    param.enabled = e.target.checked;
                    if (param.in === 'query') syncParamsToUrl(tab);
                }
            }
            // Delete
            if (e.target.classList.contains('kv-delete-btn') || e.target.closest('.kv-delete-btn')) {
                const btn = e.target.classList.contains('kv-delete-btn') ? e.target : e.target.closest('.kv-delete-btn');
                const index = parseInt(btn.dataset.index);
                if (!isNaN(index)) {
                    tab.params.splice(index, 1);
                    renderParamsUI(tab);
                    syncParamsToUrl(tab);
                }
            }
        };
    }

    function createParamRow(p, idx, isPath, tab) {
        // We need the index in the REAL tab.params array
        // But renderParamsUI iterates filtered arrays. 
        // Let's find the real index.
        // Issue: if duplicates exist, indexOf might fail. 
        // Better: renderParamsUI should iterate the main array? No, we split sections.
        // Solution: Assign a unique ID to each param object if not present? Or just search by ref?
        // Let's just use `tab.params.indexOf(p)` for now.

        // Wait, `tab` is available in closure of renderParamsUI.
        const realIndex = tab.params.indexOf(p);

        const row = document.createElement('div');
        row.className = 'kv-row';
        row.innerHTML = `
            <input type="checkbox" class="kv-checkbox" ${p.enabled ? 'checked' : ''} data-index="${realIndex}" ${isPath ? 'disabled checked' : ''}>
            <input type="text" class="kv-input" value="${p.name}" placeholder="Key" data-type="key" data-in="${p.in}" data-index="${realIndex}" ${isPath ? 'disabled' : ''}>
            <input type="text" class="kv-input" value="${p.value}" placeholder="Value" data-type="value" data-in="${p.in}" data-index="${realIndex}">
            <button class="kv-delete-btn" data-index="${realIndex}" ${isPath ? 'disabled' : ''}>&times;</button>
        `;
        return row;
    }

    // URL Input Listener for Two-Way Binding
    runnerUrl.addEventListener('input', () => {
        if (!activeSessionKey || !runnerSessions[activeSessionKey]) return;
        const session = runnerSessions[activeSessionKey];
        const tab = session.tabs.find(t => t.id === session.activeTabId);
        if (tab) {
            tab.url = runnerUrl.value;
            syncUrlToParams(tab, true); // Render UI
            updateActiveTabState();
        }
    });

    function renderRunnerAuthInputs() {
        if (!activeSessionKey || !runnerSessions[activeSessionKey]) return;
        const session = runnerSessions[activeSessionKey];
        const tab = session.tabs.find(t => t.id === session.activeTabId);
        if (!tab) return;

        const type = runnerAuthSelected.dataset.value || 'inherit';
        runnerAuthInputs.innerHTML = '';

        // Helper to create input
        const createInput = (label, id, value, placeholder, type = 'text') => {
            return `
                <div class="auth-col">
                    <label>${label}</label>
                    <input type="${type}" id="${id}" value="${value || ''}" placeholder="${placeholder}">
                </div>
            `;
        };

        if (type === 'inherit') {
            runnerAuthInputs.innerHTML = `<div class="auth-description">This request is using the <strong>Authorization</strong> settings from the currently active global profile.</div>`;
        } else if (type === 'none') {
            runnerAuthInputs.innerHTML = `<div class="auth-description">This request does not use any authorization.</div>`;
        } else if (type === 'bearer') {
            runnerAuthInputs.innerHTML = `
                <div class="auth-input-wrapper">
                    <div class="auth-row">
                        ${createInput('Token', 'runner-auth-bearer', tab.authData?.bearer, 'e.g. eyJhbGciOi...')}
                    </div>
                </div>
            `;
            document.getElementById('runner-auth-bearer').addEventListener('input', (e) => {
                if (!tab.authData) tab.authData = {};
                tab.authData.bearer = e.target.value;
            });
        } else if (type === 'basic') {
            runnerAuthInputs.innerHTML = `
                <div class="auth-input-wrapper">
                    <div class="auth-row">
                        ${createInput('Username', 'runner-auth-user', tab.authData?.basicUser, 'Username')}
                        ${createInput('Password', 'runner-auth-pass', tab.authData?.basicPass, 'Password', 'password')}
                    </div>
                </div>
            `;
            document.getElementById('runner-auth-user').addEventListener('input', (e) => {
                if (!tab.authData) tab.authData = {};
                tab.authData.basicUser = e.target.value;
            });
            document.getElementById('runner-auth-pass').addEventListener('input', (e) => {
                if (!tab.authData) tab.authData = {};
                tab.authData.basicPass = e.target.value;
            });
        } else if (type === 'apikey') {
            runnerAuthInputs.innerHTML = `
                <div class="auth-input-wrapper">
                    <div class="auth-row">
                        ${createInput('Key', 'runner-auth-key', tab.authData?.apiKeyKey, 'e.g. X-API-Key')}
                        ${createInput('Value', 'runner-auth-val', tab.authData?.apiKeyValue, 'Value')}
                    </div>
                    <div class="auth-row">
                         <div class="auth-col">
                            <label>Add to</label>
                            <select id="runner-auth-loc">
                                <option value="header" ${tab.authData?.apiKeyLoc === 'header' ? 'selected' : ''}>Header</option>
                                <option value="query" ${tab.authData?.apiKeyLoc === 'query' ? 'selected' : ''}>Query Params</option>
                            </select>
                        </div>
                    </div>
                </div>
            `;
            document.getElementById('runner-auth-key').addEventListener('input', (e) => {
                if (!tab.authData) tab.authData = {};
                tab.authData.apiKeyKey = e.target.value;
            });
            document.getElementById('runner-auth-val').addEventListener('input', (e) => {
                if (!tab.authData) tab.authData = {};
                tab.authData.apiKeyValue = e.target.value;
            });
            document.getElementById('runner-auth-loc').addEventListener('change', (e) => {
                if (!tab.authData) tab.authData = {};
                tab.authData.apiKeyLoc = e.target.value;
            });
        } else {
            // It's a specific profile
            const profile = profiles.find(p => p.id === type);
            if (profile) {
                runnerAuthInputs.innerHTML = `
                    <div class="auth-description">
                        Using credentials from profile: <strong>${profile.name}</strong> (${profile.type})
                    </div>
                `;
            }
        }
    }

    function renderHeadersUI(tab) {
        runnerHeadersContainer.innerHTML = '';

        // Existing Headers
        tab.headers.forEach((h, index) => {
            const row = document.createElement('div');
            row.className = 'kv-row';
            row.innerHTML = `
                <input type="checkbox" class="kv-checkbox header-checkbox" ${h.enabled !== false ? 'checked' : ''} data-index="${index}">
                <input type="text" class="kv-input header-key" placeholder="Key" value="${h.key}" data-index="${index}">
                <input type="text" class="kv-input header-val" placeholder="Value" value="${h.value}" data-index="${index}">
                <button class="kv-delete-btn header-delete" data-index="${index}">&times;</button>
            `;
            runnerHeadersContainer.appendChild(row);
        });

        // New Header Row
        const emptyRow = document.createElement('div');
        emptyRow.className = 'kv-row';
        emptyRow.innerHTML = `
            <input type="checkbox" class="kv-checkbox" disabled>
            <input type="text" class="kv-input header-key-new" placeholder="Key">
            <input type="text" class="kv-input header-val-new" placeholder="Value">
            <button class="kv-delete-btn" disabled>&times;</button>
        `;
        runnerHeadersContainer.appendChild(emptyRow);

        // Event Delegation
        runnerHeadersContainer.oninput = (e) => {
            const target = e.target;

            // Handle New Row
            if (target.classList.contains('header-key-new') || target.classList.contains('header-val-new')) {
                const row = target.closest('.kv-row');
                const key = row.querySelector('.header-key-new').value;
                const val = row.querySelector('.header-val-new').value;
                const isKey = target.classList.contains('header-key-new');

                if (key || val) {
                    tab.headers.push({ key: key, value: val, enabled: true });
                    renderHeadersUI(tab);

                    // Restore Focus
                    const newIndex = tab.headers.length - 1;
                    const selector = isKey ? '.header-key' : '.header-val';
                    const newInput = runnerHeadersContainer.querySelector(`${selector}[data-index="${newIndex}"]`);
                    if (newInput) {
                        newInput.focus();
                        newInput.setSelectionRange(newInput.value.length, newInput.value.length);
                    }
                }
                return;
            }

            // Handle Existing Inputs
            if (target.classList.contains('header-key') || target.classList.contains('header-val')) {
                const index = parseInt(target.dataset.index);
                const header = tab.headers[index];
                if (header) {
                    if (target.classList.contains('header-key')) header.key = target.value;
                    else header.value = target.value;
                }
            }
        };

        runnerHeadersContainer.onclick = (e) => {
            // Toggle Checkbox
            if (e.target.classList.contains('header-checkbox')) {
                const index = parseInt(e.target.dataset.index);
                const header = tab.headers[index];
                if (header) {
                    header.enabled = e.target.checked;
                }
            }

            // Delete
            if (e.target.classList.contains('header-delete')) {
                const index = parseInt(e.target.dataset.index);
                tab.headers.splice(index, 1);
                renderHeadersUI(tab);
            }
        };
    }

    // Removed addHeaderRow and removeHeaderRow as they are replaced by dynamic logic
    // window.removeHeaderRow = ... 
    // window.addHeaderRow = ...

    function renderBodyUI(tab) {
        // 1. Set Radio Button
        const radios = document.querySelectorAll('input[name="body-type"]');
        radios.forEach(r => {
            r.checked = r.value === tab.bodyType;
            r.onchange = (e) => {
                tab.bodyType = e.target.value;
                renderBodyUI(tab);
            };
        });

        // 2. Show/Hide Sections
        ['none', 'form-data', 'urlencoded', 'raw', 'binary'].forEach(type => {
            const el = document.getElementById(`body-${type}`);
            if (el) el.style.display = (type === tab.bodyType || (type === 'urlencoded' && tab.bodyType === 'x-www-form-urlencoded')) ? 'block' : 'none';
        });

        // 3. Render Specific UIs
        if (tab.bodyType === 'form-data') {
            renderKeyValueTable(document.getElementById('body-form-data-container'), tab.bodyFormData, (newData) => {
                tab.bodyFormData = newData;
            }, true); // true = support file type
        } else if (tab.bodyType === 'x-www-form-urlencoded') {
            renderKeyValueTable(document.getElementById('body-urlencoded-container'), tab.bodyUrlEncoded, (newData) => {
                tab.bodyUrlEncoded = newData;
            }, false);
        } else if (tab.bodyType === 'raw') {
            const rawSelected = document.getElementById('runner-body-raw-selected');
            const rawInput = document.getElementById('runner-body-input');
            const highlightLayer = document.getElementById('runner-body-highlight').querySelector('code');

            // Update Dropdown UI
            const rawTypes = {
                'application/json': 'JSON',
                'text/plain': 'Text',
                'text/html': 'HTML',
                'application/xml': 'XML',
                'application/javascript': 'JavaScript'
            };
            rawSelected.textContent = rawTypes[tab.rawType] || 'JSON';
            rawSelected.dataset.value = tab.rawType || 'application/json';

            rawInput.value = tab.body || '';

            // Trigger highlight update
            updateEditorHighlight(rawInput.value, tab.rawType || 'application/json');

            rawInput.oninput = (e) => {
                tab.body = e.target.value;
                updateEditorHighlight(e.target.value, tab.rawType || 'application/json');
            };
        } else if (tab.bodyType === 'binary') {
            const fileInput = document.getElementById('runner-body-file');
            const fileText = document.getElementById('runner-body-file-text');

            if (tab.bodyBinary) {
                fileText.textContent = tab.bodyBinary.name;
            } else {
                fileText.textContent = 'No file chosen';
            }

            fileInput.onchange = (e) => {
                if (e.target.files.length > 0) {
                    tab.bodyBinary = e.target.files[0];
                    fileText.textContent = tab.bodyBinary.name;
                } else {
                    tab.bodyBinary = null;
                    fileText.textContent = 'No file chosen';
                }
            };
        }
    }

    function renderKeyValueTable(container, data, onUpdate, supportFile = false) {
        container.innerHTML = '';

        // Existing Rows
        data.forEach((row, index) => {
            const div = document.createElement('div');
            div.className = 'kv-row';

            let valueInput = `<input type="text" class="kv-input kv-val" placeholder="Value" value="${row.value || ''}" data-index="${index}">`;
            if (supportFile && row.type === 'file') {
                const fileName = row.file ? row.file.name : 'No file chosen';
                valueInput = `
                    <div class="file-input-wrapper" style="flex: 1;">
                        <div class="file-input-btn">Choose File</div>
                        <span class="file-input-text" id="kv-file-text-${index}">${fileName}</span>
                        <input type="file" class="kv-input kv-file-input" data-index="${index}">
                    </div>
                `;
            }

            const typeSelect = supportFile ? `
                <select class="kv-input kv-type-select" data-index="${index}" style="width: 80px;">
                    <option value="text" ${row.type !== 'file' ? 'selected' : ''}>Text</option>
                    <option value="file" ${row.type === 'file' ? 'selected' : ''}>File</option>
                </select>
            ` : '';

            div.innerHTML = `
                <input type="checkbox" class="kv-checkbox kv-enabled" ${row.enabled !== false ? 'checked' : ''} data-index="${index}">
                <input type="text" class="kv-input kv-key" placeholder="Key" value="${row.key || ''}" data-index="${index}">
                ${typeSelect}
                ${valueInput}
                <button class="kv-delete-btn" data-index="${index}">&times;</button>
            `;
            container.appendChild(div);
        });

        // Empty Row
        const emptyRow = document.createElement('div');
        emptyRow.className = 'kv-row';
        const emptyTypeSelect = supportFile ? `
            <select class="kv-input kv-type-select-new" style="width: 80px;">
                <option value="text">Text</option>
                <option value="file">File</option>
            </select>
        ` : '';

        emptyRow.innerHTML = `
            <input type="checkbox" class="kv-checkbox" disabled>
            <input type="text" class="kv-input kv-key-new" placeholder="Key">
            ${emptyTypeSelect}
            <input type="text" class="kv-input kv-val-new" placeholder="Value">
            <button class="kv-delete-btn" disabled>&times;</button>
        `;
        container.appendChild(emptyRow);

        // Events
        container.onclick = (e) => {
            if (e.target.classList.contains('kv-delete-btn')) {
                const index = parseInt(e.target.dataset.index);
                if (!isNaN(index)) {
                    data.splice(index, 1);
                    onUpdate(data);
                    renderKeyValueTable(container, data, onUpdate, supportFile);
                }
            }
            if (e.target.classList.contains('kv-enabled')) {
                const index = parseInt(e.target.dataset.index);
                if (data[index]) data[index].enabled = e.target.checked;
            }
        };

        container.oninput = (e) => {
            const target = e.target;

            // New Row Logic
            if (target.classList.contains('kv-key-new') || target.classList.contains('kv-val-new')) {
                const row = target.closest('.kv-row');
                const key = row.querySelector('.kv-key-new').value;
                const val = row.querySelector('.kv-val-new') ? row.querySelector('.kv-val-new').value : ''; // File input might not have value
                const type = supportFile ? row.querySelector('.kv-type-select-new').value : 'text';

                if (key || val) {
                    data.push({ key, value: val, type: type, enabled: true });
                    onUpdate(data);
                    renderKeyValueTable(container, data, onUpdate, supportFile);

                    // Focus back
                    const newIndex = data.length - 1;
                    const selector = target.classList.contains('kv-key-new') ? '.kv-key' : '.kv-val';
                    const input = container.querySelector(`${selector}[data-index="${newIndex}"]`);
                    if (input) {
                        input.focus();
                        if (input.type === 'text') input.setSelectionRange(input.value.length, input.value.length);
                    }
                }
                return;
            }

            // Existing Row Logic
            if (target.classList.contains('kv-key') || target.classList.contains('kv-val')) {
                const index = parseInt(target.dataset.index);
                if (data[index]) {
                    if (target.classList.contains('kv-key')) data[index].key = target.value;
                    else data[index].value = target.value;
                }
            }
        };

        if (supportFile) {
            container.onchange = (e) => {
                // Existing Row Type Change
                if (e.target.classList.contains('kv-type-select')) {
                    const index = parseInt(e.target.dataset.index);
                    if (data[index]) {
                        data[index].type = e.target.value;
                        data[index].value = '';
                        onUpdate(data);
                        renderKeyValueTable(container, data, onUpdate, supportFile);
                    }
                }
                // New Row Type Change
                if (e.target.classList.contains('kv-type-select-new')) {
                    const type = e.target.value;
                    // Add new row immediately
                    data.push({ key: '', value: '', type: type, enabled: true });
                    onUpdate(data);
                    renderKeyValueTable(container, data, onUpdate, supportFile);

                    // Focus the key of the new row
                    const newIndex = data.length - 1;
                    const keyInput = container.querySelector(`.kv-key[data-index="${newIndex}"]`);
                    if (keyInput) keyInput.focus();
                }
                // File Input Change
                if (e.target.classList.contains('kv-file-input')) {
                    const index = parseInt(e.target.dataset.index);
                    if (data[index] && e.target.files.length > 0) {
                        data[index].file = e.target.files[0];
                        // Update text immediately
                        const textSpan = document.getElementById(`kv-file-text-${index}`);
                        if (textSpan) textSpan.textContent = data[index].file.name;
                    }
                }
            };
        }
    }

    // Raw Type Dropdown Logic
    function initRawTypeDropdown() {
        const dropdown = document.getElementById('runner-body-raw-type-dropdown');
        const selected = document.getElementById('runner-body-raw-selected');
        const optionsContainer = document.getElementById('runner-body-raw-options');

        if (!dropdown || !selected || !optionsContainer) return;

        const rawTypes = [
            { value: 'application/json', label: 'JSON' },
            { value: 'text/plain', label: 'Text' },
            { value: 'text/html', label: 'HTML' },
            { value: 'application/xml', label: 'XML' },
            { value: 'application/javascript', label: 'JavaScript' }
        ];

        // Populate Options
        optionsContainer.innerHTML = rawTypes.map(opt => `
            <div class="raw-type-option" data-value="${opt.value}">${opt.label}</div>
        `).join('');

        // Toggle
        dropdown.addEventListener('click', () => {
            // CSS handles display via focus-within, but we might want explicit toggle if needed
            // For now, rely on focus-within
        });

        // Select Option
        optionsContainer.addEventListener('click', (e) => {
            if (e.target.classList.contains('raw-type-option')) {
                const value = e.target.dataset.value;
                const label = e.target.textContent;

                selected.textContent = label;
                selected.dataset.value = value;

                // Update State
                if (activeSessionKey && runnerSessions[activeSessionKey]) {
                    const session = runnerSessions[activeSessionKey];
                    const tab = session.tabs.find(t => t.id === session.activeTabId);
                    if (tab) {
                        tab.rawType = value;
                        // Update highlight immediately
                        const rawInput = document.getElementById('runner-body-input');
                        updateEditorHighlight(rawInput.value, value);
                    }
                }

                // Close dropdown (blur)
                dropdown.blur();
            }
        });
    }

    // --- Custom Code Editor Logic ---

    function initCodeEditor() {
        const input = document.getElementById('runner-body-input');
        const highlight = document.getElementById('runner-body-highlight');
        const formatBtn = document.getElementById('runner-body-format-btn');
        const suggestionBox = document.getElementById('editor-suggestion-box');
        const mirror = document.getElementById('editor-caret-mirror');

        if (!input || !highlight) return;

        let activeIndex = 0;
        let isInserting = false;

        // Sync Scroll
        input.addEventListener('scroll', () => {
            highlight.scrollTop = input.scrollTop;
            highlight.scrollLeft = input.scrollLeft;
        });

        // Handle Input for Suggestions
        input.addEventListener('input', (e) => {
            if (isInserting) return;

            const cursor = input.selectionStart;
            const text = input.value;
            const type = getActiveTabBodyType(); // Helper needed or access global state

            // Simple word extraction
            const left = text.slice(0, cursor);
            const match = left.match(/([a-zA-Z0-9_]+)$/);

            if (match) {
                const query = match[1];
                const suggestions = getSuggestions(query, type);
                if (suggestions.length > 0) {
                    showSuggestions(suggestions, cursor, query.length);
                } else {
                    hideSuggestions();
                }
            } else if (type === 'text/html' || type === 'application/xml') {
                // HTML Tag suggestion
                const tagMatch = left.match(/<([a-zA-Z0-9]*)$/);
                if (tagMatch) {
                    const query = tagMatch[1];
                    const suggestions = getSuggestions(query, 'tag');
                    if (suggestions.length > 0) {
                        showSuggestions(suggestions, cursor, query.length);
                    } else {
                        hideSuggestions();
                    }
                } else {
                    hideSuggestions();
                }
            } else {
                hideSuggestions();
            }

            // JSON Validation
            if (type === 'application/json') {
                validateJSON(text);
            } else {
                // Clear validation status for other types
                const statusBar = document.getElementById('editor-status-bar');
                if (statusBar) {
                    statusBar.className = 'editor-status-bar';
                    statusBar.style.display = 'none';
                }
            }
        });

        // Handle Keyboard Navigation & Smart Typing
        input.addEventListener('keydown', (e) => {
            // 1. Suggestion Box Navigation
            if (suggestionBox.style.display === 'block') {
                const items = suggestionBox.querySelectorAll('.suggestion-item');
                if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    activeIndex = (activeIndex + 1) % items.length;
                    updateActiveItem(items);
                    return;
                } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    activeIndex = (activeIndex - 1 + items.length) % items.length;
                    updateActiveItem(items);
                    return;
                } else if (e.key === 'Enter' || e.key === 'Tab') {
                    e.preventDefault();
                    const selected = items[activeIndex];
                    if (selected) {
                        insertSuggestion(selected.dataset.value, selected.dataset.offset);
                    }
                    return;
                } else if (e.key === 'Escape') {
                    hideSuggestions();
                    return;
                }
            }

            // 2. Smart Typing Logic
            const start = input.selectionStart;
            const end = input.selectionEnd;
            const val = input.value;
            const type = getActiveTabBodyType();

            // Auto-close Pairs
            const pairs = {
                '{': '}',
                '[': ']',
                '(': ')',
                '"': '"',
                "'": "'",
                '`': '`'
            };

            if (pairs[e.key]) {
                e.preventDefault();
                const closing = pairs[e.key];
                input.value = val.substring(0, start) + e.key + closing + val.substring(end);
                input.selectionStart = input.selectionEnd = start + 1;
                input.dispatchEvent(new Event('input'));
                return;
            }

            // Skip closing char if typed
            if (Object.values(pairs).includes(e.key)) {
                if (val[start] === e.key) {
                    e.preventDefault();
                    input.selectionStart = input.selectionEnd = start + 1;
                    return;
                }
            }

            // Auto-close Tags (HTML/XML)
            if (e.key === '>' && (type === 'text/html' || type === 'application/xml')) {
                const before = val.substring(0, start);
                const tagMatch = before.match(/<([a-zA-Z0-9\-]+)(?:\s[^>]*)?$/);

                // Check if it's a void tag or already closed
                if (tagMatch) {
                    const tagName = tagMatch[1];
                    const voidTags = ['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'];
                    if (!voidTags.includes(tagName.toLowerCase())) {
                        e.preventDefault();
                        input.value = val.substring(0, start) + '>' + `</${tagName}>` + val.substring(end);
                        input.selectionStart = input.selectionEnd = start + 1;
                        input.dispatchEvent(new Event('input'));
                        return;
                    }
                }
            }

            // Smart Enter
            if (e.key === 'Enter') {
                e.preventDefault();

                // Get current line indentation
                const lines = val.substring(0, start).split('\n');
                const currentLine = lines[lines.length - 1];
                const indentMatch = currentLine.match(/^\s*/);
                const indent = indentMatch ? indentMatch[0] : '';

                // Check if between braces/tags
                const charBefore = val[start - 1];
                const charAfter = val[start];

                if ((charBefore === '{' && charAfter === '}') ||
                    (charBefore === '[' && charAfter === ']') ||
                    (charBefore === '>' && charAfter === '<')) {

                    const extraIndent = '    '; // 4 spaces
                    const newText = '\n' + indent + extraIndent + '\n' + indent;
                    input.value = val.substring(0, start) + newText + val.substring(end);
                    input.selectionStart = input.selectionEnd = start + indent.length + extraIndent.length + 1;
                } else {
                    input.value = val.substring(0, start) + '\n' + indent + val.substring(end);
                    input.selectionStart = input.selectionEnd = start + indent.length + 1;
                }
                input.dispatchEvent(new Event('input'));
                return;
            }

            // Backspace (Delete pair if empty)
            if (e.key === 'Backspace') {
                if (start === end && start > 0) {
                    const charBefore = val[start - 1];
                    const charAfter = val[start];
                    if (pairs[charBefore] === charAfter) {
                        e.preventDefault();
                        input.value = val.substring(0, start - 1) + val.substring(end + 1);
                        input.selectionStart = input.selectionEnd = start - 1;
                        input.dispatchEvent(new Event('input'));
                        return;
                    }
                }
            }

            // Tab Indent (Existing)
            if (e.key === 'Tab') {
                e.preventDefault();
                const spaces = '    '; // 4 spaces
                input.value = input.value.substring(0, start) + spaces + input.value.substring(end);
                input.selectionStart = input.selectionEnd = start + spaces.length;
                input.dispatchEvent(new Event('input'));
            }
        });

        // Format Button
        if (formatBtn) {
            formatBtn.addEventListener('click', () => {
                if (activeSessionKey && runnerSessions[activeSessionKey]) {
                    const session = runnerSessions[activeSessionKey];
                    const tab = session.tabs.find(t => t.id === session.activeTabId);
                    if (tab && tab.body) {
                        const formatted = formatCode(tab.body, tab.rawType);
                        tab.body = formatted;
                        input.value = formatted;
                        updateEditorHighlight(formatted, tab.rawType);
                    }
                }
            });
        }

        // Helper Functions
        function showSuggestions(list, cursorIndex, queryLength) {
            suggestionBox.innerHTML = '';
            activeIndex = 0;
            list.forEach((item, index) => {
                const li = document.createElement('li');
                li.className = `suggestion-item ${index === 0 ? 'active' : ''}`;
                li.dataset.value = item.value;
                li.dataset.offset = queryLength;
                li.innerHTML = `<span>${item.label}</span><span class="suggestion-type">${item.type}</span>`;
                li.onclick = () => insertSuggestion(item.value, queryLength);
                suggestionBox.appendChild(li);
            });

            // Position Box
            const coords = getCursorCoordinates(input, cursorIndex);
            suggestionBox.style.left = `${coords.left}px`;
            suggestionBox.style.top = `${coords.top + 20}px`; // 20px line height approx
            suggestionBox.style.display = 'block';
        }

        function hideSuggestions() {
            suggestionBox.style.display = 'none';
        }

        function updateActiveItem(items) {
            items.forEach(item => item.classList.remove('active'));
            items[activeIndex].classList.add('active');
            items[activeIndex].scrollIntoView({ block: 'nearest' });
        }

        function insertSuggestion(value, offset) {
            const cursor = input.selectionStart;
            const text = input.value;
            const before = text.substring(0, cursor - offset);
            const after = text.substring(cursor);

            // Prevent suggestion logic from triggering again
            isInserting = true;
            input.value = before + value + after;
            const newCursor = before.length + value.length;
            input.selectionStart = input.selectionEnd = newCursor;

            hideSuggestions();
            input.focus();
            input.dispatchEvent(new Event('input'));
            isInserting = false;
        }

        function getActiveTabBodyType() {
            if (activeSessionKey && runnerSessions[activeSessionKey]) {
                const session = runnerSessions[activeSessionKey];
                const tab = session.tabs.find(t => t.id === session.activeTabId);
                return tab ? tab.rawType : 'application/json';
            }
            return 'application/json';
        }

        // Mirror Div Logic for Coordinates
        function getCursorCoordinates(textarea, position) {
            const mirror = document.getElementById('editor-caret-mirror');
            const computed = window.getComputedStyle(textarea);

            mirror.style.width = computed.width;
            mirror.style.fontFamily = computed.fontFamily;
            mirror.style.fontSize = computed.fontSize;
            mirror.style.lineHeight = computed.lineHeight;
            mirror.style.padding = computed.padding;

            const text = textarea.value.substring(0, position);
            mirror.textContent = text;

            const span = document.createElement('span');
            span.textContent = '|';
            mirror.appendChild(span);

            return {
                top: span.offsetTop - textarea.scrollTop,
                left: span.offsetLeft - textarea.scrollLeft
            };
        }
    }

    function getSuggestions(query, type) {
        const suggestions = [];
        const lowerQuery = query.toLowerCase();

        // Common JS Keywords
        const jsKeywords = ['const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'switch', 'case', 'break', 'continue', 'try', 'catch', 'finally', 'class', 'extends', 'import', 'export', 'default', 'null', 'true', 'false', 'undefined', 'async', 'await', 'new', 'this', 'typeof', 'instanceof'];
        const jsBuiltins = ['console', 'Math', 'JSON', 'Promise', 'Array', 'Object', 'String', 'Number', 'Boolean', 'Date', 'RegExp', 'Map', 'Set', 'window', 'document'];

        // HTML Tags
        const htmlTags = ['div', 'span', 'p', 'a', 'img', 'button', 'input', 'form', 'label', 'h1', 'h2', 'h3', 'ul', 'li', 'table', 'tr', 'td', 'th', 'thead', 'tbody', 'script', 'style', 'link', 'meta', 'head', 'body', 'html'];

        if (type === 'application/javascript') {
            jsKeywords.forEach(k => {
                if (k.startsWith(lowerQuery)) suggestions.push({ label: k, value: k, type: 'keyword' });
            });
            jsBuiltins.forEach(k => {
                if (k.toLowerCase().startsWith(lowerQuery)) suggestions.push({ label: k, value: k, type: 'class' });
            });
        } else if (type === 'tag' || type === 'text/html') {
            htmlTags.forEach(t => {
                if (t.startsWith(lowerQuery)) suggestions.push({ label: t, value: t, type: 'tag' });
            });
        } else if (type === 'application/xml') {
            // XML specific suggestions (basic)
            const xmlTags = ['xml', 'root', 'item', 'key', 'value'];
            xmlTags.forEach(t => {
                if (t.startsWith(lowerQuery)) suggestions.push({ label: t, value: t, type: 'tag' });
            });
        } else if (type === 'application/json') {
            ['true', 'false', 'null'].forEach(k => {
                if (k.startsWith(lowerQuery)) suggestions.push({ label: k, value: k, type: 'value' });
            });
        }

        return suggestions.slice(0, 10); // Limit to 10
    }

    function updateEditorHighlight(code, type) {
        const highlightCode = document.getElementById('runner-body-highlight').querySelector('code');
        if (!highlightCode) return;

        // Escape HTML to prevent injection in non-highlighted parts
        const escapeHtml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

        if (type === 'application/json') {
            highlightCode.innerHTML = highlightJSON(code);
        } else if (type === 'text/html' || type === 'application/xml') {
            highlightCode.innerHTML = highlightXML(code);
        } else if (type === 'application/javascript') {
            highlightCode.innerHTML = highlightJS(code);
        } else {
            highlightCode.innerHTML = escapeHtml(code);
        }
    }

    function highlightJSON(json) {
        if (!json) return '';
        json = json.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        return json.replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g, function (match) {
            let cls = 'token-number';
            if (/^"/.test(match)) {
                if (/:$/.test(match)) {
                    cls = 'token-key';
                } else {
                    cls = 'token-string';
                }
            } else if (/true|false/.test(match)) {
                cls = 'token-boolean';
            } else if (/null/.test(match)) {
                cls = 'token-null';
            }
            return '<span class="' + cls + '">' + match + '</span>';
        });
    }

    function highlightXML(xml) {
        if (!xml) return '';

        // 1. Escape HTML first
        let formatted = xml.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

        // Simple Regex for XML/HTML highlighting
        return formatted.replace(/(&lt;\/?[a-zA-Z0-9\-]+)(&gt;)?|(&lt;[a-zA-Z0-9\-]+)|(\s+[a-zA-Z0-9\-]+)(=)("[^"]*")|(&lt;!--[\s\S]*?--&gt;)/g, function (match, tagClose, closeBracket, tagOpen, attrName, attrEq, attrVal, comment) {
            if (comment) return '<span class="token-comment">' + comment + '</span>';
            if (tagClose) return '<span class="token-tag">' + tagClose + '</span>' + (closeBracket ? '<span class="token-tag">' + closeBracket + '</span>' : '');
            if (tagOpen) return '<span class="token-tag">' + tagOpen + '</span>';
            if (attrName) return '<span class="token-attr-name">' + attrName + '</span>' + '<span class="token-operator">' + attrEq + '</span>' + '<span class="token-attr-value">' + attrVal + '</span>';
            return match;
        });
    }

    function highlightJS(js) {
        if (!js) return '';

        // 1. Escape HTML first
        let formatted = js.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

        // 2. Extract Strings and Comments to placeholders
        // This prevents keywords inside strings/comments or their generated HTML from being highlighted
        const placeholders = {};
        let pIndex = 0;

        // Combined regex for Strings and Comments
        // Strings: "...", '...', `...`
        // Comments: //..., /*...*/
        const tokenRegex = /(".*?"|'.*?'|`[\s\S]*?`|\/\/.*|\/\*[\s\S]*?\*\/)/g;

        formatted = formatted.replace(tokenRegex, function (match) {
            const pid = `___TOKEN_${pIndex++}___`;
            let cls = 'token-string';
            if (match.startsWith('//') || match.startsWith('/*')) {
                cls = 'token-comment';
            }
            placeholders[pid] = `<span class="${cls}">${match}</span>`;
            return pid;
        });

        // 3. Highlight Keywords, Numbers, Functions in the remaining text
        const keywords = 'break|case|catch|class|const|continue|debugger|default|delete|do|else|export|extends|finally|for|function|if|import|in|instanceof|new|return|super|switch|this|throw|try|typeof|var|void|while|with|yield|let|static|enum|await|async';

        // Keywords
        formatted = formatted.replace(new RegExp('\\b(' + keywords + ')\\b', 'g'), '<span class="token-keyword">$1</span>');

        // Numbers (integers, decimals, hex)
        formatted = formatted.replace(/\b(\d+)\b/g, '<span class="token-number">$1</span>');

        // Functions (identifier followed by ()
        formatted = formatted.replace(/\b([a-zA-Z0-9_]+)(?=\()/g, '<span class="token-function">$1</span>');

        // 4. Restore Placeholders
        formatted = formatted.replace(/___TOKEN_\d+___/g, function (match) {
            return placeholders[match] || match;
        });

        return formatted;
    }

    function formatCode(code, type) {
        try {
            if (type === 'application/json') {
                return JSON.stringify(JSON.parse(code), null, 4);
            } else if (type === 'text/html' || type === 'application/xml') {
                // Simple XML/HTML formatter
                let formatted = '';
                let pad = 0;
                code.split(/>\s*</).forEach(node => {
                    if (node.match(/^\/\w/)) pad -= 1;
                    formatted += new Array(pad * 4 + 1).join(' ') + '<' + node + '>\r\n';
                    if (node.match(/^<?\w[^>]*[^\/]$/) && !node.startsWith('!')) pad += 1;
                });
                return formatted.trim();
            }
            return code; // Fallback
        } catch (e) {
            return code; // On error return original
        }
    }

    function validateJSON(code) {
        const statusBar = document.getElementById('editor-status-bar');
        if (!statusBar) return;

        if (!code.trim()) {
            statusBar.style.display = 'none';
            statusBar.className = 'editor-status-bar';
            return;
        }

        try {
            JSON.parse(code);
            statusBar.textContent = 'Valid JSON';
            statusBar.className = 'editor-status-bar success';
        } catch (e) {
            statusBar.textContent = e.message;
            statusBar.className = 'editor-status-bar error';
        }
    }

    async function executeRunnerRequest() {
        if (!activeSessionKey || !runnerSessions[activeSessionKey]) return;
        const session = runnerSessions[activeSessionKey];
        const tab = session.tabs.find(t => t.id === session.activeTabId);
        if (!tab) return;

        runnerResponsePreview.textContent = 'Loading...';
        const startTime = Date.now();

        let finalUrl = tab.url.split('?')[0];
        const headers = {};

        // Sync Headers
        tab.headers.forEach(h => {
            if (h.enabled !== false && h.key) {
                headers[h.key] = h.value;
            }
        });

        // Use tab.params for final URL construction
        // Path Params
        tab.params.filter(p => p.in === 'path' && p.enabled).forEach(p => {
            finalUrl = finalUrl.replace(`{${p.name}}`, p.value).replace(`:${p.name}`, p.value);
        });

        // Query Params
        const queryParams = new URLSearchParams();
        tab.params.filter(p => p.in === 'query' && p.enabled).forEach(p => {
            queryParams.append(p.name, p.value);
        });

        if (queryParams.toString()) {
            finalUrl += '?' + queryParams.toString();
        }

        // Auth Logic
        // Helper for applying profile auth
        function applyAuthFromProfile(profile) {
            if (!profile || !profile.value) return;
            if (profile.type === 'bearer') {
                headers['Authorization'] = `Bearer ${profile.value}`;
            } else if (profile.type === 'basic') {
                const { user, pass } = profile.value;
                if (user) headers['Authorization'] = `Basic ${btoa(user + ':' + pass)}`;
            } else if (profile.type === 'apikey') {
                const { key, value, loc } = profile.value;
                if (loc === 'header') headers[key] = value;
                else if (loc === 'query') {
                    if (finalUrl.includes('?')) finalUrl += `&${key}=${value}`;
                    else finalUrl += `?${key}=${value}`;
                }
            }
        }

        if (tab.authType === 'inherit') {
            applyAuthFromProfile(profiles.find(p => p.id === currentProfileId));
        } else if (tab.authType === 'bearer') {
            if (tab.authData?.bearer) headers['Authorization'] = `Bearer ${tab.authData.bearer}`;
        } else if (tab.authType === 'basic') {
            if (tab.authData?.basicUser) {
                headers['Authorization'] = `Basic ${btoa(tab.authData.basicUser + ':' + (tab.authData.basicPass || ''))}`;
            }
        } else if (tab.authType === 'apikey') {
            const { apiKeyKey, apiKeyValue, apiKeyLoc } = tab.authData || {};
            if (apiKeyKey && apiKeyValue) {
                if (apiKeyLoc === 'query') {
                    if (finalUrl.includes('?')) finalUrl += `&${apiKeyKey}=${apiKeyValue}`;
                    else finalUrl += `?${apiKeyKey}=${apiKeyValue}`;
                } else {
                    headers[apiKeyKey] = apiKeyValue;
                }
            }
        } else if (tab.authType !== 'none') {
            // Specific Profile
            applyAuthFromProfile(profiles.find(p => p.id === tab.authType));
        }

        const options = {
            method: tab.method,
            headers: headers
        };

        // Body Logic
        if (['POST', 'PUT', 'PATCH'].includes(tab.method)) {
            if (tab.bodyType === 'raw') {
                if (tab.body) {
                    options.body = tab.body;
                    headers['Content-Type'] = tab.rawType || 'application/json';
                }
            } else if (tab.bodyType === 'form-data') {
                const formData = new FormData();
                tab.bodyFormData.forEach(item => {
                    if (item.enabled !== false && item.key) {
                        if (item.type === 'file' && item.file) {
                            formData.append(item.key, item.file);
                        } else {
                            formData.append(item.key, item.value);
                        }
                    }
                });
                options.body = formData;
                // Note: Content-Type header should NOT be set manually for FormData, browser does it with boundary
                delete headers['Content-Type'];
            } else if (tab.bodyType === 'x-www-form-urlencoded') {
                const params = new URLSearchParams();
                tab.bodyUrlEncoded.forEach(item => {
                    if (item.enabled !== false && item.key) {
                        params.append(item.key, item.value);
                    }
                });
                options.body = params;
                headers['Content-Type'] = 'application/x-www-form-urlencoded';
            } else if (tab.bodyType === 'binary') {
                if (tab.bodyBinary) {
                    options.body = tab.bodyBinary;
                    headers['Content-Type'] = tab.bodyBinary.type || 'application/octet-stream';
                }
            }
        }

        try {
            const res = await fetch(finalUrl, options);
            const text = await res.text();
            const time = Date.now() - startTime;

            let data;
            try {
                data = JSON.parse(text);
            } catch {
                data = text;
            }

            tab.response = {
                status: res.status,
                statusText: res.statusText,
                time: time,
                size: text.length,
                body: typeof data === 'object' ? JSON.stringify(data, null, 2) : data
            };

            renderResponseUI(tab.response);

        } catch (err) {
            tab.response = {
                status: 'Error',
                statusText: err.message,
                time: 0,
                size: 0,
                body: ''
            };
            renderResponseUI(tab.response);
        }
    }

    function renderResponseUI(response) {
        runnerStatus.textContent = `${response.status} ${response.statusText}`;
        runnerStatus.style.color = response.status >= 200 && response.status < 300 ? 'var(--post-color)' : 'var(--delete-color)';
        runnerTime.textContent = `${response.time}ms`;
        runnerSize.textContent = `${(response.size / 1024).toFixed(2)} KB`;
        runnerResponsePreview.textContent = response.body;
    }
});
