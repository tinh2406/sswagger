const State = {
    spec: null,
    profiles: JSON.parse(localStorage.getItem('swagger_auth_profiles')) || [],
    currentProfileId: localStorage.getItem('swagger_active_profile_id') || null,
    runnerSessions: {},
    activeSessionKey: null,

    // Flows
    flows: JSON.parse(localStorage.getItem('swagger_custom_flows')) || [],
    activeFlowId: localStorage.getItem('swagger_active_flow_id') || null,

    init() {
        if (this.profiles.length === 0) {
            const defaultProfile = { id: 'default', name: 'Default Profile', type: 'bearer', value: '' };
            this.profiles.push(defaultProfile);
            this.currentProfileId = 'default';
            this.saveProfiles();
        }

        if (this.flows.length === 0) {
            const defaultFlow = {
                id: 'flow_default',
                name: 'Default Test Flow',
                description: 'Custom chain of API endpoints',
                variables: {},
                steps: []
            };
            this.flows.push(defaultFlow);
            this.activeFlowId = 'flow_default';
            this.saveFlows();
        } else if (!this.activeFlowId || !this.flows.find(f => f.id === this.activeFlowId)) {
            this.activeFlowId = this.flows[0].id;
            this.saveFlows();
        }
    },

    saveProfiles() {
        localStorage.setItem('swagger_auth_profiles', JSON.stringify(this.profiles));
        localStorage.setItem('swagger_active_profile_id', this.currentProfileId);
    },

    saveFlows() {
        localStorage.setItem('swagger_custom_flows', JSON.stringify(this.flows));
        localStorage.setItem('swagger_active_flow_id', this.activeFlowId);
    },

    getActiveFlow() {
        return this.flows.find(f => f.id === this.activeFlowId) || this.flows[0] || null;
    },

    setActiveFlow(flowId) {
        if (this.flows.some(f => f.id === flowId)) {
            this.activeFlowId = flowId;
            this.saveFlows();
        }
    },

    getCurrentProfile() {
        return this.profiles.find(p => p.id === this.currentProfileId);
    },

    getActiveSession() {
        if (!this.activeSessionKey || !this.runnerSessions[this.activeSessionKey]) return null;
        return this.runnerSessions[this.activeSessionKey];
    },

    getActiveTab() {
        const session = this.getActiveSession();
        if (!session) return null;
        return session.tabs.find(t => t.id === session.activeTabId);
    }
};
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

function marked(text) {
    return text
        .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
        .replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank">$1</a>')
        .replace(/\n/g, '<br>');
}

function escapeHtml(text) {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function formatCode(code, type) {
    try {
        if (type === 'application/json') {
            return JSON.stringify(JSON.parse(code), null, 4);
        } else if (type === 'text/html' || type === 'application/xml') {
            let formatted = '';
            let pad = 0;
            code.split(/>\s*</).forEach(node => {
                if (node.match(/^\/\w/)) pad -= 1;
                formatted += new Array(pad * 4 + 1).join(' ') + '<' + node + '>\r\n';
                if (node.match(/^<?\w[^>]*[^\/]$/) && !node.startsWith('!')) pad += 1;
            });
            return formatted.trim();
        }
        return code;
    } catch (e) {
        return code;
    }
}
function initAuth() {
    const authModal = document.getElementById('auth-modal');
    const authSaveBtn = document.getElementById('auth-save-btn');
    const authLogoutBtn = document.getElementById('auth-logout-btn');
    const closeButtons = document.querySelectorAll('.close-modal');
    const authTypeSelect = document.getElementById('auth-type-select');

    const profileSelect = document.getElementById('auth-profile-select');
    const headerProfileSelect = document.getElementById('header-profile-select');
    const newProfileBtn = document.getElementById('auth-new-profile-btn');
    const deleteProfileBtn = document.getElementById('auth-delete-profile-btn');
    const profileNameGroup = document.getElementById('profile-name-group');
    const profileNameInput = document.getElementById('auth-profile-name');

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

    function renderProfiles() {
        const options = State.profiles.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
        profileSelect.innerHTML = options;
        headerProfileSelect.innerHTML = options;

        profileSelect.value = State.currentProfileId;
        headerProfileSelect.value = State.currentProfileId;

        loadProfileToUI(State.currentProfileId);
    }

    function loadProfileToUI(id) {
        const profile = State.profiles.find(p => p.id === id);
        if (!profile) return;

        profileNameInput.value = profile.name;
        authTypeSelect.value = profile.type;
        authTypeSelect.dispatchEvent(new Event('change'));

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
        State.currentProfileId = e.target.value;
        headerProfileSelect.value = State.currentProfileId;
        State.saveProfiles();
        loadProfileToUI(State.currentProfileId);
        updateAuthButtonState();
    });

    headerProfileSelect.addEventListener('change', (e) => {
        State.currentProfileId = e.target.value;
        profileSelect.value = State.currentProfileId;
        State.saveProfiles();
        loadProfileToUI(State.currentProfileId);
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
        State.profiles.push(newProfile);
        State.currentProfileId = newId;
        State.saveProfiles();
        renderProfiles();

        profileNameGroup.style.display = 'block';
        profileNameInput.focus();
        profileNameInput.select();
    });

    deleteProfileBtn.addEventListener('click', () => {
        if (State.profiles.length <= 1) {
            alert('Cannot delete the last profile.');
            return;
        }
        if (confirm('Delete this profile?')) {
            State.profiles = State.profiles.filter(p => p.id !== State.currentProfileId);
            State.currentProfileId = State.profiles[0].id;
            State.saveProfiles();
            renderProfiles();
        }
    });

    profileNameInput.addEventListener('input', (e) => {
        const profile = State.profiles.find(p => p.id === State.currentProfileId);
        if (profile) {
            profile.name = e.target.value;
            const option = profileSelect.querySelector(`option[value="${State.currentProfileId}"]`);
            if (option) option.textContent = e.target.value;

            const headerOption = headerProfileSelect.querySelector(`option[value="${State.currentProfileId}"]`);
            if (headerOption) headerOption.textContent = e.target.value;

            State.saveProfiles();
            updateAuthButtonState();
        }
    });

    profileNameGroup.style.display = 'block';

    authSaveBtn.addEventListener('click', () => {
        const profile = State.profiles.find(p => p.id === State.currentProfileId);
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

        State.saveProfiles();
        updateAuthButtonState();
        authModal.style.display = 'none';
    });

    authLogoutBtn.addEventListener('click', () => {
        const profile = State.profiles.find(p => p.id === State.currentProfileId);
        if (profile) {
            profile.value = '';
            State.saveProfiles();
            loadProfileToUI(State.currentProfileId);
            updateAuthButtonState();
        }
        authModal.style.display = 'none';
    });

    return { renderProfiles };
}

function updateAuthButtonState() {
    const btn = document.querySelector('.btn-authorize');
    const authLogoutBtn = document.getElementById('auth-logout-btn');
    if (!btn) return;

    const profile = State.profiles.find(p => p.id === State.currentProfileId);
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
function renderUI(data) {
    const ui = document.getElementById('swagger-ui');
    ui.innerHTML = '';
    renderInfo(ui, data.info);
    renderServers(data.servers);
    renderPaths(ui, data.paths, data.tags);
}

function renderInfo(ui, info) {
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
    const serverContainer = document.getElementById('server-container');
    serverContainer.innerHTML = `
        <select class="servers-select" id="server-select">
            ${servers.map(s => `<option value="${s.url}">${s.url} ${s.description ? `- ${s.description}` : ''}</option>`).join('')}
        </select>
    `;
}

function renderPaths(ui, paths, tags = []) {
    const taggedOps = {};

    tags.forEach(t => {
        taggedOps[t.name] = { ...t, operations: [] };
    });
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

    const authOptions = [
        { value: 'default', label: 'Default (Global)' },
        { value: 'none', label: 'No Auth' },
        ...State.profiles.map(p => ({ value: p.id, label: p.name }))
    ];

    card.innerHTML = `
        <div class="op-block-summary">
            <span class="op-block-summary-method">${op.method}</span>
            <span class="op-block-summary-path">${op.path}</span>
            <span class="op-block-summary-description">${op.summary || ''}</span>
            <button class="btn-pin-flow" title="Pin to Test Flow" onclick="pinOperationToFlow(event, '${op.method}', '${op.path}', this)">
                <span>📌 + Flow</span>
            </button>
        </div>
        <div class="op-block-body">
            <div class="op-controls">
                <div class="op-auth-select-wrapper">
                    <label>Auth:</label>
                    <select class="op-auth-select">
                        ${authOptions.map(o => `<option value="${o.value}">${o.label}</option>`).join('')}
                    </select>
                </div>
                <div style="display:flex; gap:0.5rem; align-items:center;">
                    <button class="btn-pin-flow" onclick="pinOperationToFlow(event, '${op.method}', '${op.path}', this)">📌 Pin to Flow</button>
                    <button class="btn-open-tab" onclick="openInTab('${op.method}', '${op.path}')">Open in Runner</button>
                </div>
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
                            const contentTypes = res.content ? Object.keys(res.content) : [];
                            const preferredContent = res.content?.['application/json'] || res.content?.[contentTypes[0]];
                            const schema = preferredContent?.schema;
                            return `
                            <tr>
                                <td class="response-col-status">${status}</td>
                                <td class="response-col-desc">
                                    <div class="response-desc-text">${res.description || ''}</div>
                                    ${contentTypes.length ? `<div class="response-content-types">Returns: ${contentTypes.join(', ')}</div>` : ''}
                                    ${schema ? `
                                        <details class="response-schema-details" open>
                                            <summary class="response-schema-summary">
                                                Response Body Schema
                                                <svg class="schema-icon" viewBox="0 0 24 24" width="16" height="16">
                                                    <path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="m6 9 6 6 6-6"/>
                                                </svg>
                                            </summary>
                                            <div class="schema-tree">
                                                ${renderSchema(schema)}
                                            </div>
                                        </details>
                                    ` : '<div class="response-content-types muted">No response body schema</div>'}
                                </td>
                            </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>

            <div class="execution-result" style="display: none;">
                <div class="op-section-header">Response Result</div>
                <pre class="response-body">Waiting...</pre>
            </div>
        </div>
    `;

    card.querySelector('.op-block-summary').addEventListener('click', (e) => {
        if (e.target.closest('.btn-pin-flow')) return;
        card.classList.toggle('is-open');
    });

    return card;
}

window.pinOperationToFlow = (event, method, path, btn) => {
    if (event) event.stopPropagation();
    if (window.FlowEngine) {
        window.FlowEngine.addOperationToActiveFlow(method, path);
        if (btn) {
            const origText = btn.innerHTML;
            btn.classList.add('pinned');
            btn.innerHTML = '<span>✓ Pinned</span>';
            setTimeout(() => {
                btn.classList.remove('pinned');
                btn.innerHTML = origText;
            }, 1200);
        }
        if (typeof renderFlowDrawer === 'function') renderFlowDrawer();
        if (typeof updateFlowHeaderBadge === 'function') updateFlowHeaderBadge();
    }
};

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

function renderRequestBody(requestBody) {
    if (!requestBody || !requestBody.content) return '';

    const contentTypes = Object.keys(requestBody.content);
    const preferredContent = requestBody.content['application/json'] || requestBody.content[contentTypes[0]];
    const schema = preferredContent?.schema;
    const initialContent = schema ? JSON.stringify(generateExample(schema), null, 2) : '';
    const requiredBadge = requestBody.required ? '<span class="schema-required-badge">required</span>' : '<span class="schema-optional-badge">optional</span>';

    return `
        <div class="op-section-header">Request Body ${requiredBadge}</div>
        <div class="request-body-container">
            <div class="body-controls">
                <div class="content-type-info" title="${contentTypes.join(', ')}">
                    Content-Type: ${contentTypes.join(', ')}
                    ${requestBody.description ? `<span class="body-description">— ${requestBody.description}</span>` : ''}
                </div>
                <div class="view-toggle">
                    <button class="btn-view-toggle active" onclick="toggleBodyView(this, 'edit')">Example</button>
                    <button class="btn-view-toggle" onclick="toggleBodyView(this, 'schema')">Schema</button>
                </div>
            </div>

            <div class="body-view-content view-edit">
                <textarea class="body-input" placeholder="No request body example available">${htmlEscape(initialContent)}</textarea>
            </div>

            <div class="body-view-content view-schema" style="display: none;">
                ${schema ? `
                    <div class="schema-tree">
                        ${renderSchema(schema)}
                    </div>
                ` : '<p style="color: var(--text-secondary);">No schema available</p>'}
            </div>
        </div>
    `;
}

function resolveRef(ref) {
    if (!ref || !State.spec || !ref.startsWith('#/')) return null;
    return ref.slice(2).split('/').reduce((obj, key) => obj?.[key], State.spec);
}

function resolveSchema(schema, seen = new Set()) {
    if (!schema) return schema;
    if (schema.$ref) {
        if (seen.has(schema.$ref)) return { type: 'object', description: `Circular reference: ${schema.$ref}` };
        seen.add(schema.$ref);
        const resolved = resolveRef(schema.$ref);
        if (!resolved) return schema;
        const { $ref, ...overrides } = schema;
        return { ...resolveSchema(resolved, seen), ...overrides };
    }
    return schema;
}

function getRefName(ref) {
    return ref ? ref.split('/').pop() : '';
}

function getTypeLabel(schema) {
    const resolved = resolveSchema(schema) || {};
    const type = resolved.type || (resolved.properties ? 'object' : 'object');
    if (type === 'array') {
        const item = resolveSchema(resolved.items || {});
        return `array<${item?.type || getRefName(resolved.items?.$ref) || 'object'}>`;
    }
    return resolved.format ? `${type}:${resolved.format}` : type;
}

function generateExample(schema, seen = new Set()) {
    schema = resolveSchema(schema, seen);
    if (!schema) return '';
    if (schema.example !== undefined) return schema.example;
    if (schema.default !== undefined) return schema.default;
    if (schema.enum && schema.enum.length > 0) return schema.enum[0];
    if (schema.allOf?.length) return Object.assign({}, ...schema.allOf.map(s => generateExample(s, seen)));
    if (schema.oneOf?.length) return generateExample(schema.oneOf[0], seen);
    if (schema.anyOf?.length) return generateExample(schema.anyOf[0], seen);

    if (schema.type === 'object' || schema.properties) {
        const obj = {};
        Object.entries(schema.properties || {}).forEach(([k, v]) => {
            obj[k] = generateExample(v, new Set(seen));
        });
        return obj;
    } else if (schema.type === 'array') {
        return [generateExample(schema.items || {}, new Set(seen))];
    } else if (schema.type === 'string') {
        if (schema.format === 'date-time') return new Date().toISOString();
        if (schema.format === 'date') return new Date().toISOString().slice(0, 10);
        if (schema.format === 'email') return 'user@example.com';
        return 'string';
    } else if (schema.type === 'number' || schema.type === 'integer') {
        return 0;
    } else if (schema.type === 'boolean') {
        return true;
    }
    return '';
}

function renderSchema(schema, level = 0, fieldName = '') {
    if (!schema) return '';
    const originalRef = schema.$ref;
    schema = resolveSchema(schema);
    const indent = level * 16;

    if (schema.allOf?.length || schema.oneOf?.length || schema.anyOf?.length) {
        const list = schema.allOf || schema.oneOf || schema.anyOf;
        return list.map(item => renderSchema(item, level, fieldName)).join('');
    }

    if (schema.type === 'object' || schema.properties) {
        let html = `<div class="schema-object">`;
        if (fieldName || originalRef || schema.description) {
            html += `
                <div class="schema-row schema-row-root" style="margin-left: ${indent}px">
                    ${fieldName ? `<span class="schema-key">${htmlEscape(fieldName)}</span>` : ''}
                    <span class="schema-type">${htmlEscape(getRefName(originalRef) || getTypeLabel(schema))}</span>
                    ${schema.description ? `<span class="schema-desc">- ${htmlEscape(schema.description)}</span>` : ''}
                </div>
            `;
        }

        const required = schema.required || [];
        Object.entries(schema.properties || {}).forEach(([key, prop]) => {
            const resolvedProp = resolveSchema(prop);
            const isRequired = required.includes(key);
            const enumText = resolvedProp?.enum?.length ? ` enum: ${resolvedProp.enum.join(' | ')}` : '';
            const exampleText = resolvedProp?.example !== undefined ? ` example: ${String(resolvedProp.example)}` : '';
            html += `
                <div class="schema-row" style="margin-left: ${indent}px">
                    <span class="schema-key">${htmlEscape(key)}</span>
                    <span class="${isRequired ? 'schema-required-badge' : 'schema-optional-badge'}">${isRequired ? 'required' : 'optional'}</span>
                    <span class="schema-type">${htmlEscape(getTypeLabel(prop))}</span>
                    ${resolvedProp?.description ? `<span class="schema-desc">- ${htmlEscape(resolvedProp.description)}</span>` : ''}
                    ${enumText ? `<span class="schema-enum">${htmlEscape(enumText)}</span>` : ''}
                    ${exampleText ? `<span class="schema-example">${htmlEscape(exampleText)}</span>` : ''}
                </div>
            `;
            if (resolvedProp?.properties || resolvedProp?.items || prop.$ref) {
                html += renderSchema(prop, level + 1);
            }
        });
        html += `</div>`;
        return html;
    }

    if (schema.type === 'array') {
        return `
            <div class="schema-row" style="margin-left: ${indent}px">
                ${fieldName ? `<span class="schema-key">${htmlEscape(fieldName)}</span>` : ''}
                <span class="schema-type">${htmlEscape(getTypeLabel(schema))}</span>
                ${schema.description ? `<span class="schema-desc">- ${htmlEscape(schema.description)}</span>` : ''}
            </div>
            ${renderSchema(schema.items || {}, level + 1)}
        `;
    }

    return `
        <div class="schema-row" style="margin-left: ${indent}px">
            ${fieldName ? `<span class="schema-key">${htmlEscape(fieldName)}</span>` : ''}
            <span class="schema-type">${htmlEscape(getTypeLabel(schema))}</span>
            ${schema.description ? `<span class="schema-desc">- ${htmlEscape(schema.description)}</span>` : ''}
        </div>
    `;
}

function htmlEscape(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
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

window.executeRequest = async (method, path, btn) => {
    const body = btn.closest('.op-block-body');
    const resultDiv = body.querySelector('.execution-result');
    const resultPre = resultDiv.querySelector('.response-body');
    const serverUrl = document.getElementById('server-select').value;

    resultDiv.style.display = 'block';
    resultPre.textContent = 'Loading...';

    const activeFlow = State.getActiveFlow();
    const flowVars = activeFlow ? activeFlow.variables : {};

    let finalUrl = serverUrl + path;
    if (window.FlowEngine) {
        finalUrl = FlowEngine.interpolate(finalUrl, flowVars);
    }
    const queryParams = new URLSearchParams();
    const headers = {};

    const authSelect = body.querySelector('.op-auth-select');
    const authMode = authSelect.value;
    let profileToUse = null;

    if (authMode === 'default') {
        profileToUse = State.profiles.find(p => p.id === State.currentProfileId);
    } else if (authMode !== 'none') {
        profileToUse = State.profiles.find(p => p.id === authMode);
    }

    if (profileToUse && profileToUse.value) {
        if (profileToUse.type === 'bearer') {
            const token = window.FlowEngine ? FlowEngine.interpolate(profileToUse.value, flowVars) : profileToUse.value;
            headers['Authorization'] = `Bearer ${token}`;
        } else if (profileToUse.type === 'basic') {
            const { user, pass } = profileToUse.value;
            if (user) {
                const u = window.FlowEngine ? FlowEngine.interpolate(user, flowVars) : user;
                const p = window.FlowEngine ? FlowEngine.interpolate(pass || '', flowVars) : (pass || '');
                const token = btoa(`${u}:${p}`);
                headers['Authorization'] = `Basic ${token}`;
            }
        } else if (profileToUse.type === 'apikey') {
            const { key, value, loc } = profileToUse.value;
            if (key && value) {
                const k = window.FlowEngine ? FlowEngine.interpolate(key, flowVars) : key;
                const v = window.FlowEngine ? FlowEngine.interpolate(value, flowVars) : value;
                if (loc === 'header') {
                    headers[k] = v;
                } else if (loc === 'query') {
                    queryParams.append(k, v);
                }
            }
        }
    }

    body.querySelectorAll('tr[data-param-in]').forEach(row => {
        const name = row.dataset.paramName;
        const type = row.dataset.paramIn;
        const rawVal = row.querySelector('input').value;

        if (!rawVal) return;
        const val = window.FlowEngine ? FlowEngine.interpolate(rawVal, flowVars) : rawVal;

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
        options.body = window.FlowEngine ? FlowEngine.interpolate(bodyInput.value, flowVars) : bodyInput.value;
    }

    try {
        const res = await fetch(finalUrl, options);
        const data = await res.json().catch(() => null) || await res.text();

        resultPre.textContent = JSON.stringify(data, null, 2);
        const statusLine = document.createElement('div');
        statusLine.style.marginBottom = '10px';
        const statusColor = res.ok ? 'var(--post-color)' : 'var(--delete-color)';
        statusLine.innerHTML = `<strong style="color: ${statusColor}">Status: ${res.status} ${res.statusText}</strong>`;

        const prevStatus = resultDiv.querySelector('div');
        if (prevStatus && prevStatus !== resultPre.previousElementSibling) {
            prevStatus.remove();
        }

        resultDiv.insertBefore(statusLine, resultPre);

    } catch (err) {
        resultPre.textContent = 'Error: ' + err.message;
    }
};
function loadTabToUI(tab) {
    if (!tab) return;
    const runnerWorkspace = document.getElementById('runner-workspace');
    const runnerEmptyState = document.getElementById('runner-empty-state');
    const runnerUrl = document.getElementById('runner-url');
    const selected = document.getElementById('runner-method-selected');
    const runnerAuthSelected = document.getElementById('runner-auth-selected');

    runnerWorkspace.style.display = 'flex';
    runnerEmptyState.style.display = 'none';

    selected.textContent = tab.method;
    selected.className = `dropdown-selected method-${tab.method.toLowerCase()}`;

    runnerUrl.value = tab.url;

    const authValue = tab.authType || 'inherit';
    const standardLabels = {
        'inherit': 'Inherit from Profile',
        'none': 'No Auth',
        'bearer': 'Bearer Token',
        'basic': 'Basic Auth',
        'apikey': 'API Key'
    };

    let authLabel = standardLabels[authValue];
    if (!authLabel) {
        const profile = State.profiles.find(p => p.id === authValue);
        authLabel = profile ? profile.name : authValue;
    }

    runnerAuthSelected.textContent = authLabel;
    runnerAuthSelected.dataset.value = authValue;

    if (!tab.bodyType) tab.bodyType = 'none';
    if (!tab.bodyFormData) tab.bodyFormData = [];
    if (!tab.bodyUrlEncoded) tab.bodyUrlEncoded = [];
    if (!tab.rawType) tab.rawType = 'application/json';

    renderBodyUI(tab);

    if (!tab.params) tab.params = [];
    tab.params.forEach(p => {
        if (p.enabled === undefined) p.enabled = true;
        if (p.value === undefined) p.value = '';
    });

    syncUrlToParams(tab, false);
    renderParamsUI(tab);
    renderRunnerAuthInputs();
    renderHeadersUI(tab);

    if (tab.response) {
        renderResponseUI(tab.response);
    } else {
        document.getElementById('runner-status').textContent = '';
        document.getElementById('runner-time').textContent = '';
        document.getElementById('runner-size').textContent = '';
        document.getElementById('runner-response-preview').textContent = 'Hit Send to get a response';
    }
}

function syncUrlToParams(tab, shouldRender = true) {
    const url = tab.url;
    if (!url) return;

    try {
        const pathVars = [];
        const pathRegex = /[:{]([^}/]+)}?/g;
        let match;
        while ((match = pathRegex.exec(url)) !== null) {
            pathVars.push(match[1]);
        }

        pathVars.forEach(name => {
            if (!tab.params.find(p => p.name === name && p.in === 'path')) {
                tab.params.push({ name, in: 'path', value: '', enabled: true });
            }
        });
        tab.params = tab.params.filter(p => {
            if (p.in === 'path') return pathVars.includes(p.name);
            return true;
        });

        const [base, queryString] = url.split('?');
        const foundParams = [];

        if (queryString) {
            const searchParams = new URLSearchParams(queryString);
            searchParams.forEach((value, key) => {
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

        tab.params = tab.params.filter(p => {
            if (p.in === 'query') {
                if (foundParams.includes(p)) return true;
                if (!p.enabled) return true;
                return false;
            }
            return true;
        });

    } catch (e) {
        console.error("Error parsing URL", e);
    }

    if (shouldRender) renderParamsUI(tab);
}

function syncParamsToUrl(tab) {
    let url = tab.url.split('?')[0];

    const queryParams = new URLSearchParams();
    tab.params.filter(p => p.in === 'query' && p.enabled).forEach(p => {
        if (p.name) queryParams.append(p.name, p.value);
    });

    const qs = queryParams.toString();
    if (qs) {
        url += '?' + qs;
    }

    tab.url = url;
    document.getElementById('runner-url').value = url;
}

function renderParamsUI(tab) {
    const runnerParamsContainer = document.getElementById('runner-params-container');
    runnerParamsContainer.innerHTML = '';

    const pathParams = tab.params.filter(p => p.in === 'path');
    const pathSection = document.createElement('div');
    pathSection.className = 'runner-params-section';
    pathSection.innerHTML = `<div class="runner-params-section-title">Path Variables</div>`;

    if (pathParams.length > 0) {
        pathParams.forEach((p, idx) => {
            const row = createParamRow(p, idx, true, tab);
            pathSection.appendChild(row);
        });
    } else {
        pathSection.innerHTML += '<p style="color:#888; font-size:0.85rem; padding-left:4px;">No path variables</p>';
    }
    runnerParamsContainer.appendChild(pathSection);

    const queryParams = tab.params.filter(p => p.in === 'query');
    const querySection = document.createElement('div');
    querySection.className = 'runner-params-section';
    querySection.innerHTML = `<div class="runner-params-section-title">Query Parameters</div>`;

    queryParams.forEach((p, idx) => {
        const row = createParamRow(p, idx, false, tab);
        querySection.appendChild(row);
    });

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

    runnerParamsContainer.oninput = (e) => {
        const target = e.target;
        if (target.classList.contains('query-param-key-new') || target.classList.contains('query-param-val-new')) {
            const row = target.closest('.kv-row');
            const key = row.querySelector('.query-param-key-new').value;
            const val = row.querySelector('.query-param-val-new').value;
            const isKey = target.classList.contains('query-param-key-new');

            if (key || val) {
                tab.params.push({ name: key, value: val, in: 'query', enabled: true });
                renderParamsUI(tab);

                const newIndex = tab.params.length - 1;
                const type = isKey ? 'key' : 'value';
                const newInput = runnerParamsContainer.querySelector(`.kv-input[data-index="${newIndex}"][data-type="${type}"]`);
                if (newInput) {
                    newInput.focus();
                    newInput.setSelectionRange(newInput.value.length, newInput.value.length);
                }

                syncParamsToUrl(tab);
            }
            return;
        }

        if (target.classList.contains('kv-input')) {
            const type = target.dataset.type;
            const index = parseInt(target.dataset.index);
            const param = tab.params[index];
            if (param) {
                if (type === 'key') param.name = target.value;
                else param.value = target.value;

                if (param.in === 'query') syncParamsToUrl(tab);
            }
        }
    };

    runnerParamsContainer.onclick = (e) => {
        if (e.target.classList.contains('kv-checkbox')) {
            const index = parseInt(e.target.dataset.index);
            const param = tab.params[index];
            if (param) {
                param.enabled = e.target.checked;
                if (param.in === 'query') syncParamsToUrl(tab);
            }
        }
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

function renderHeadersUI(tab) {
    const runnerHeadersContainer = document.getElementById('runner-headers-container');
    runnerHeadersContainer.innerHTML = '';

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

    const emptyRow = document.createElement('div');
    emptyRow.className = 'kv-row';
    emptyRow.innerHTML = `
        <input type="checkbox" class="kv-checkbox" disabled>
        <input type="text" class="kv-input header-key-new" placeholder="Key">
        <input type="text" class="kv-input header-val-new" placeholder="Value">
        <button class="kv-delete-btn" disabled>&times;</button>
    `;
    runnerHeadersContainer.appendChild(emptyRow);

    runnerHeadersContainer.oninput = (e) => {
        const target = e.target;

        if (target.classList.contains('header-key-new') || target.classList.contains('header-val-new')) {
            const row = target.closest('.kv-row');
            const key = row.querySelector('.header-key-new').value;
            const val = row.querySelector('.header-val-new').value;
            const isKey = target.classList.contains('header-key-new');

            if (key || val) {
                tab.headers.push({ key: key, value: val, enabled: true });
                renderHeadersUI(tab);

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
        if (e.target.classList.contains('header-checkbox')) {
            const index = parseInt(e.target.dataset.index);
            const header = tab.headers[index];
            if (header) {
                header.enabled = e.target.checked;
            }
        }

        if (e.target.classList.contains('header-delete')) {
            const index = parseInt(e.target.dataset.index);
            tab.headers.splice(index, 1);
            renderHeadersUI(tab);
        }
    };
}

function renderBodyUI(tab) {
    const radios = document.querySelectorAll('input[name="body-type"]');
    radios.forEach(r => {
        r.checked = r.value === tab.bodyType;
        r.onchange = (e) => {
            tab.bodyType = e.target.value;
            renderBodyUI(tab);
        };
    });

    ['none', 'form-data', 'urlencoded', 'raw', 'binary'].forEach(type => {
        const el = document.getElementById(`body-${type}`);
        if (el) el.style.display = (type === tab.bodyType || (type === 'urlencoded' && tab.bodyType === 'x-www-form-urlencoded')) ? 'block' : 'none';
    });

    if (tab.bodyType === 'form-data') {
        renderKeyValueTable(document.getElementById('body-form-data-container'), tab.bodyFormData, (newData) => {
            tab.bodyFormData = newData;
        }, true);
    } else if (tab.bodyType === 'x-www-form-urlencoded') {
        renderKeyValueTable(document.getElementById('body-urlencoded-container'), tab.bodyUrlEncoded, (newData) => {
            tab.bodyUrlEncoded = newData;
        }, false);
    } else if (tab.bodyType === 'raw') {
        const rawSelected = document.getElementById('runner-body-raw-selected');
        const rawInput = document.getElementById('runner-body-input');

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

        if (target.classList.contains('kv-key-new') || target.classList.contains('kv-val-new')) {
            const row = target.closest('.kv-row');
            const key = row.querySelector('.kv-key-new').value;
            const val = row.querySelector('.kv-val-new') ? row.querySelector('.kv-val-new').value : '';
            const type = supportFile ? row.querySelector('.kv-type-select-new').value : 'text';

            if (key || val) {
                data.push({ key, value: val, type: type, enabled: true });
                onUpdate(data);
                renderKeyValueTable(container, data, onUpdate, supportFile);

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
            if (e.target.classList.contains('kv-type-select')) {
                const index = parseInt(e.target.dataset.index);
                if (data[index]) {
                    data[index].type = e.target.value;
                    data[index].value = '';
                    onUpdate(data);
                    renderKeyValueTable(container, data, onUpdate, supportFile);
                }
            }
            if (e.target.classList.contains('kv-type-select-new')) {
                const type = e.target.value;
                data.push({ key: '', value: '', type: type, enabled: true });
                onUpdate(data);
                renderKeyValueTable(container, data, onUpdate, supportFile);

                const newIndex = data.length - 1;
                const keyInput = container.querySelector(`.kv-key[data-index="${newIndex}"]`);
                if (keyInput) keyInput.focus();
            }
            if (e.target.classList.contains('kv-file-input')) {
                const index = parseInt(e.target.dataset.index);
                if (data[index] && e.target.files.length > 0) {
                    data[index].file = e.target.files[0];
                    const textSpan = document.getElementById(`kv-file-text-${index}`);
                    if (textSpan) textSpan.textContent = data[index].file.name;
                }
            }
        };
    }
}
function initRunnerAuth() {
    const runnerAuthDropdown = document.getElementById('runner-auth-dropdown');
    const runnerAuthSelected = document.getElementById('runner-auth-selected');
    const runnerAuthOptions = document.getElementById('runner-auth-options');

    function populateAuthOptions() {
        runnerAuthOptions.innerHTML = '';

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

        if (State.profiles.length > 0) {
            const separator = document.createElement('div');
            separator.className = 'auth-group-header';
            separator.textContent = 'Global Profiles';
            runnerAuthOptions.appendChild(separator);

            State.profiles.forEach(p => {
                const div = document.createElement('div');
                div.className = 'dropdown-option';
                div.textContent = p.name;
                div.onclick = (e) => {
                    e.stopPropagation();
                    selectAuthType(p.id, p.name);
                    runnerAuthDropdown.classList.remove('open');
                };
                runnerAuthOptions.appendChild(div);
            });
        }
    }

    runnerAuthDropdown.addEventListener('click', () => {
        populateAuthOptions();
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
        renderRunnerAuthInputs();
    }
}

function renderRunnerAuthInputs() {
    const tab = State.getActiveTab();
    if (!tab) return;

    const runnerAuthSelected = document.getElementById('runner-auth-selected');
    const runnerAuthInputs = document.getElementById('runner-auth-inputs');
    const type = runnerAuthSelected.dataset.value || 'inherit';
    runnerAuthInputs.innerHTML = '';

    const createInput = (label, id, value, placeholder, inputType = 'text') => {
        return `
            <div class="auth-col">
                <label>${label}</label>
                <input type="${inputType}" id="${id}" value="${value || ''}" placeholder="${placeholder}">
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
        const profile = State.profiles.find(p => p.id === type);
        if (profile) {
            runnerAuthInputs.innerHTML = `
                <div class="auth-description">
                    Using credentials from profile: <strong>${profile.name}</strong> (${profile.type})
                </div>
            `;
        }
    }
}
function initCodeEditor() {
    const input = document.getElementById('runner-body-input');
    const highlight = document.getElementById('runner-body-highlight');
    const formatBtn = document.getElementById('runner-body-format-btn');
    const suggestionBox = document.getElementById('editor-suggestion-box');

    if (!input || !highlight) return;

    let activeIndex = 0;
    let isInserting = false;

    input.addEventListener('scroll', () => {
        highlight.scrollTop = input.scrollTop;
        highlight.scrollLeft = input.scrollLeft;
    });

    input.addEventListener('input', (e) => {
        if (isInserting) return;

        const cursor = input.selectionStart;
        const text = input.value;
        const type = getActiveTabBodyType();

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

        if (type === 'application/json') {
            validateJSON(text);
        } else {
            const statusBar = document.getElementById('editor-status-bar');
            if (statusBar) {
                statusBar.className = 'editor-status-bar';
                statusBar.style.display = 'none';
            }
        }
    });

    input.addEventListener('keydown', (e) => {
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

        const start = input.selectionStart;
        const end = input.selectionEnd;
        const val = input.value;
        const type = getActiveTabBodyType();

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

        if (Object.values(pairs).includes(e.key)) {
            if (val[start] === e.key) {
                e.preventDefault();
                input.selectionStart = input.selectionEnd = start + 1;
                return;
            }
        }

        if (e.key === '>' && (type === 'text/html' || type === 'application/xml')) {
            const before = val.substring(0, start);
            const tagMatch = before.match(/<([a-zA-Z0-9\-]+)(?:\s[^>]*)?$/);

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

        if (e.key === 'Enter') {
            e.preventDefault();

            const lines = val.substring(0, start).split('\n');
            const currentLine = lines[lines.length - 1];
            const indentMatch = currentLine.match(/^\s*/);
            const indent = indentMatch ? indentMatch[0] : '';

            const charBefore = val[start - 1];
            const charAfter = val[start];

            if ((charBefore === '{' && charAfter === '}') ||
                (charBefore === '[' && charAfter === ']') ||
                (charBefore === '>' && charAfter === '<')) {

                const extraIndent = '    ';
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

        if (e.key === 'Tab') {
            e.preventDefault();
            const spaces = '    ';
            input.value = input.value.substring(0, start) + spaces + input.value.substring(end);
            input.selectionStart = input.selectionEnd = start + spaces.length;
            input.dispatchEvent(new Event('input'));
        }
    });

    if (formatBtn) {
        formatBtn.addEventListener('click', () => {
            const tab = State.getActiveTab();
            if (tab && tab.body) {
                const formatted = formatCode(tab.body, tab.rawType);
                tab.body = formatted;
                input.value = formatted;
                updateEditorHighlight(formatted, tab.rawType);
            }
        });
    }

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

        const coords = getCursorCoordinates(input, cursorIndex);
        suggestionBox.style.left = `${coords.left}px`;
        suggestionBox.style.top = `${coords.top + 20}px`;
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

        isInserting = true;
        input.value = before + value + after;
        const newCursor = before.length + value.length;
        input.selectionStart = input.selectionEnd = newCursor;

        hideSuggestions();
        input.focus();
        input.dispatchEvent(new Event('input'));
        isInserting = false;
    }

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

function getActiveTabBodyType() {
    const tab = State.getActiveTab();
    return tab ? tab.rawType : 'application/json';
}

function getSuggestions(query, type) {
    const suggestions = [];
    const lowerQuery = query.toLowerCase();

    const jsKeywords = ['const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while', 'switch', 'case', 'break', 'continue', 'try', 'catch', 'finally', 'class', 'extends', 'import', 'export', 'default', 'null', 'true', 'false', 'undefined', 'async', 'await', 'new', 'this', 'typeof', 'instanceof'];
    const jsBuiltins = ['console', 'Math', 'JSON', 'Promise', 'Array', 'Object', 'String', 'Number', 'Boolean', 'Date', 'RegExp', 'Map', 'Set', 'window', 'document'];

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
        const xmlTags = ['xml', 'root', 'item', 'key', 'value'];
        xmlTags.forEach(t => {
            if (t.startsWith(lowerQuery)) suggestions.push({ label: t, value: t, type: 'tag' });
        });
    } else if (type === 'application/json') {
        ['true', 'false', 'null'].forEach(k => {
            if (k.startsWith(lowerQuery)) suggestions.push({ label: k, value: k, type: 'value' });
        });
    }

    return suggestions.slice(0, 10);
}

function updateEditorHighlight(code, type) {
    const highlightCode = document.getElementById('runner-body-highlight').querySelector('code');
    if (!highlightCode) return;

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

    let formatted = xml.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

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

    let formatted = js.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const placeholders = {};
    let pIndex = 0;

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

    const keywords = 'break|case|catch|class|const|continue|debugger|default|delete|do|else|export|extends|finally|for|function|if|import|in|instanceof|new|return|super|switch|this|throw|try|typeof|var|void|while|with|yield|let|static|enum|await|async';

    formatted = formatted.replace(new RegExp('\\b(' + keywords + ')\\b', 'g'), '<span class="token-keyword">$1</span>');
    formatted = formatted.replace(/\b(\d+)\b/g, '<span class="token-number">$1</span>');
    formatted = formatted.replace(/\b([a-zA-Z0-9_]+)(?=\()/g, '<span class="token-function">$1</span>');

    formatted = formatted.replace(/___TOKEN_\d+___/g, function (match) {
        return placeholders[match] || match;
    });

    return formatted;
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

    optionsContainer.innerHTML = rawTypes.map(opt => `
        <div class="raw-type-option" data-value="${opt.value}">${opt.label}</div>
    `).join('');

    optionsContainer.addEventListener('click', (e) => {
        if (e.target.classList.contains('raw-type-option')) {
            const value = e.target.dataset.value;
            const label = e.target.textContent;

            selected.textContent = label;
            selected.dataset.value = value;

            const tab = State.getActiveTab();
            if (tab) {
                tab.rawType = value;
                const rawInput = document.getElementById('runner-body-input');
                updateEditorHighlight(rawInput.value, value);
            }

            dropdown.blur();
        }
    });
}
function initRunnerRequest() {
    const runnerSendBtn = document.getElementById('runner-send-btn');
    if (runnerSendBtn) {
        runnerSendBtn.addEventListener('click', executeRunnerRequest);
    }
}

async function executeRunnerRequest() {
    const tab = State.getActiveTab();
    if (!tab) return;

    const runnerResponsePreview = document.getElementById('runner-response-preview');
    runnerResponsePreview.textContent = 'Loading...';
    const startTime = Date.now();

    const activeFlow = State.getActiveFlow();
    const flowVars = activeFlow ? activeFlow.variables : {};

    let finalUrl = tab.url.split('?')[0];
    if (window.FlowEngine) {
        finalUrl = FlowEngine.interpolate(finalUrl, flowVars);
    }
    const headers = {};

    tab.headers.forEach(h => {
        if (h.enabled !== false && h.key) {
            const k = window.FlowEngine ? FlowEngine.interpolate(h.key, flowVars) : h.key;
            const v = window.FlowEngine ? FlowEngine.interpolate(h.value || '', flowVars) : (h.value || '');
            headers[k] = v;
        }
    });

    tab.params.filter(p => p.in === 'path' && p.enabled).forEach(p => {
        const pVal = window.FlowEngine ? FlowEngine.interpolate(p.value, flowVars) : p.value;
        finalUrl = finalUrl.replace(`{${p.name}}`, pVal).replace(`:${p.name}`, pVal);
    });

    const queryParams = new URLSearchParams();
    tab.params.filter(p => p.in === 'query' && p.enabled).forEach(p => {
        const pVal = window.FlowEngine ? FlowEngine.interpolate(p.value, flowVars) : p.value;
        queryParams.append(p.name, pVal);
    });

    if (queryParams.toString()) {
        finalUrl += '?' + queryParams.toString();
    }

    function applyAuthFromProfile(profile) {
        if (!profile || !profile.value) return;
        if (profile.type === 'bearer') {
            const token = window.FlowEngine ? FlowEngine.interpolate(profile.value, flowVars) : profile.value;
            headers['Authorization'] = `Bearer ${token}`;
        } else if (profile.type === 'basic') {
            const { user, pass } = profile.value;
            const u = window.FlowEngine ? FlowEngine.interpolate(user || '', flowVars) : (user || '');
            const p = window.FlowEngine ? FlowEngine.interpolate(pass || '', flowVars) : (pass || '');
            if (u) headers['Authorization'] = `Basic ${btoa(u + ':' + p)}`;
        } else if (profile.type === 'apikey') {
            const { key, value, loc } = profile.value;
            const k = window.FlowEngine ? FlowEngine.interpolate(key || '', flowVars) : key;
            const v = window.FlowEngine ? FlowEngine.interpolate(value || '', flowVars) : value;
            if (loc === 'header') headers[k] = v;
            else if (loc === 'query') {
                if (finalUrl.includes('?')) finalUrl += `&${k}=${encodeURIComponent(v)}`;
                else finalUrl += `?${k}=${encodeURIComponent(v)}`;
            }
        }
    }

    if (tab.authType === 'inherit') {
        applyAuthFromProfile(State.profiles.find(p => p.id === State.currentProfileId));
    } else if (tab.authType === 'bearer') {
        if (tab.authData?.bearer) {
            const token = window.FlowEngine ? FlowEngine.interpolate(tab.authData.bearer, flowVars) : tab.authData.bearer;
            headers['Authorization'] = `Bearer ${token}`;
        }
    } else if (tab.authType === 'basic') {
        if (tab.authData?.basicUser) {
            const u = window.FlowEngine ? FlowEngine.interpolate(tab.authData.basicUser, flowVars) : tab.authData.basicUser;
            const p = window.FlowEngine ? FlowEngine.interpolate(tab.authData.basicPass || '', flowVars) : (tab.authData.basicPass || '');
            headers['Authorization'] = `Basic ${btoa(u + ':' + p)}`;
        }
    } else if (tab.authType === 'apikey') {
        const { apiKeyKey, apiKeyValue, apiKeyLoc } = tab.authData || {};
        if (apiKeyKey && apiKeyValue) {
            const k = window.FlowEngine ? FlowEngine.interpolate(apiKeyKey, flowVars) : apiKeyKey;
            const v = window.FlowEngine ? FlowEngine.interpolate(apiKeyValue, flowVars) : apiKeyValue;
            if (apiKeyLoc === 'query') {
                if (finalUrl.includes('?')) finalUrl += `&${k}=${encodeURIComponent(v)}`;
                else finalUrl += `?${k}=${encodeURIComponent(v)}`;
            } else {
                headers[k] = v;
            }
        }
    } else if (tab.authType !== 'none') {
        applyAuthFromProfile(State.profiles.find(p => p.id === tab.authType));
    }

    const options = {
        method: tab.method,
        headers: headers
    };

    if (['POST', 'PUT', 'PATCH'].includes(tab.method)) {
        if (tab.bodyType === 'raw') {
            if (tab.body) {
                options.body = window.FlowEngine ? FlowEngine.interpolate(tab.body, flowVars) : tab.body;
                headers['Content-Type'] = tab.rawType || 'application/json';
            }
        } else if (tab.bodyType === 'form-data') {
            const formData = new FormData();
            tab.bodyFormData.forEach(item => {
                if (item.enabled !== false && item.key) {
                    if (item.type === 'file' && item.file) {
                        formData.append(item.key, item.file);
                    } else {
                        formData.append(item.key, window.FlowEngine ? FlowEngine.interpolate(item.value, flowVars) : item.value);
                    }
                }
            });
            options.body = formData;
            delete headers['Content-Type'];
        } else if (tab.bodyType === 'x-www-form-urlencoded') {
            const params = new URLSearchParams();
            tab.bodyUrlEncoded.forEach(item => {
                if (item.enabled !== false && item.key) {
                    params.append(
                        window.FlowEngine ? FlowEngine.interpolate(item.key, flowVars) : item.key,
                        window.FlowEngine ? FlowEngine.interpolate(item.value, flowVars) : item.value
                    );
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
    document.getElementById('runner-status').textContent = `${response.status} ${response.statusText}`;
    document.getElementById('runner-status').style.color = response.status >= 200 && response.status < 300 ? 'var(--post-color)' : 'var(--delete-color)';
    document.getElementById('runner-time').textContent = `${response.time}ms`;
    document.getElementById('runner-size').textContent = `${(response.size / 1024).toFixed(2)} KB`;
    document.getElementById('runner-response-preview').textContent = response.body;
}
function initRunnerTabs() {
    const runnerModal = document.getElementById('runner-modal');
    const runnerTabsContainer = document.getElementById('runner-tabs-container');
    const runnerTabsList = document.getElementById('runner-tabs');
    const runnerCloseBtn = document.querySelector('.runner-close');
    const runnerScrollLeft = document.getElementById('runner-scroll-left');
    const runnerScrollRight = document.getElementById('runner-scroll-right');
    const runnerEmptyState = document.getElementById('runner-empty-state');
    const runnerWorkspace = document.getElementById('runner-workspace');
    const runnerUrl = document.getElementById('runner-url');

    const methods = ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'HEAD', 'OPTIONS'];
    const dropdown = document.getElementById('runner-method-dropdown');
    const selected = document.getElementById('runner-method-selected');
    const optionsContainer = document.getElementById('runner-method-options');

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

    dropdown.addEventListener('click', () => {
        dropdown.classList.toggle('open');
    });

    document.addEventListener('click', (e) => {
        if (!dropdown.contains(e.target)) {
            dropdown.classList.remove('open');
        }
    });

    function selectMethod(method) {
        selected.textContent = method;
        selected.className = `dropdown-selected method-${method.toLowerCase()}`;

        const tab = State.getActiveTab();
        if (tab) {
            tab.method = method;
            renderRunnerTabs();
        }
    }

    runnerCloseBtn.addEventListener('click', () => {
        runnerModal.style.display = 'none';
        document.body.classList.remove('no-scroll');
        State.activeSessionKey = null;
    });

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

    function renderRunnerTabs() {
        const session = State.getActiveSession();
        if (!session) return;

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

    function createNewTab() {
        const session = State.getActiveSession();
        if (!session) return;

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

    function updateActiveTabState() {
        const tab = State.getActiveTab();
        if (!tab) return;

        tab.url = runnerUrl.value;
        const runnerAuthSelected = document.getElementById('runner-auth-selected');
        tab.authType = runnerAuthSelected.dataset.value || 'inherit';
        const runnerBodyInput = document.getElementById('runner-body-input');
        if (runnerBodyInput) tab.body = runnerBodyInput.value;

        const session = State.getActiveSession();
        const tabEl = document.querySelector(`.runner-tab[data-id="${session.activeTabId}"]`);
        if (tabEl) {
            const methodSpan = tabEl.querySelector('.runner-tab-method');
            methodSpan.textContent = tab.method;
            methodSpan.style.color = `var(--${tab.method.toLowerCase()}-color)`;

            if (!tab.customName) {
                tabEl.querySelector('.runner-tab-name').textContent = tab.url || 'Untitled Request';
            }
        }
    }

    window.switchTab = (id) => {
        const session = State.getActiveSession();
        if (!session) return;

        session.activeTabId = id;
        renderRunnerTabs();
        loadTabToUI(session.tabs.find(t => t.id === id));
    };

    window.closeTab = (e, id) => {
        e.stopPropagation();
        const session = State.getActiveSession();
        if (!session) return;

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

    window.openInTab = (method, path) => {
        const key = `${method.toUpperCase()}:${path}`;
        State.activeSessionKey = key;

        if (!State.runnerSessions[key]) {
            const serverUrl = document.getElementById('server-select').value;
            const fullUrl = serverUrl + path;

            let operation = null;
            for (const [p, methods] of Object.entries(State.spec.paths)) {
                if (p === path && methods[method.toLowerCase()]) {
                    operation = methods[method.toLowerCase()];
                    break;
                }
            }

            const initialParams = (operation && operation.parameters) ?
                operation.parameters.map(p => ({ ...p, enabled: true, value: '' })) : [];

            const baseRequest = {
                method: method.toUpperCase(),
                url: fullUrl,
                params: initialParams,
                headers: [],
                authType: 'inherit',
                authData: {},
                contentType: 'application/json',
                bodyType: 'none',
                body: '',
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

            State.runnerSessions[key] = {
                tabs: [initialTab],
                activeTabId: initialTab.id,
                baseRequest: baseRequest
            };
        }

        renderRunnerTabs();
        const session = State.runnerSessions[key];
        loadTabToUI(session.tabs.find(t => t.id === session.activeTabId));

        runnerModal.style.display = 'block';
        document.body.classList.add('no-scroll');

        setTimeout(() => {
            runnerTabsContainer.scrollLeft = runnerTabsContainer.scrollWidth;
            checkScrollButtons();
        }, 0);
    };

    [runnerUrl, document.getElementById('runner-body-input')].forEach(el => {
        if (!el) return;
        el.addEventListener('input', () => {
            updateActiveTabState();
        });
    });

    runnerUrl.addEventListener('input', () => {
        const tab = State.getActiveTab();
        if (tab) {
            tab.url = runnerUrl.value;
            syncUrlToParams(tab, true);
            updateActiveTabState();
        }
    });

    const runnerPaneTabs = document.querySelectorAll('.runner-pane-tab');
    const runnerPanes = document.querySelectorAll('.runner-pane');

    runnerPaneTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            runnerPaneTabs.forEach(t => t.classList.remove('active'));
            runnerPanes.forEach(p => p.classList.remove('active'));
            tab.classList.add('active');
            document.getElementById(`pane-${tab.dataset.pane}`).classList.add('active');
        });
    });

    return { renderRunnerTabs, updateActiveTabState, checkScrollButtons };
}
// Flow Engine: Variable Interpolation, Extraction, and Execution

const FlowEngine = {
    // Replace {{variable_name}} with values from flowVars and global profiles
    interpolate(text, variables = {}) {
        if (typeof text !== 'string') return text;
        return text.replace(/\{\{\s*([a-zA-Z0-9_.\-]+)\s*\}\}/g, (match, varName) => {
            if (variables[varName] !== undefined && variables[varName] !== null) {
                return String(variables[varName]);
            }
            return match;
        });
    },

    // Extract value using dot-path or bracket notation e.g. "data.token", "users[0].id"
    extractByPath(obj, pathStr) {
        if (!obj || !pathStr) return undefined;
        const cleanPath = pathStr.trim().replace(/^response\./, '').replace(/^\$\./, '');
        const parts = cleanPath.split('.').flatMap(p => {
            const match = p.match(/^([a-zA-Z0-9_\-]+)\[(\d+)\]$/);
            if (match) return [match[1], parseInt(match[2], 10)];
            return p;
        });

        let current = obj;
        for (const part of parts) {
            if (current === undefined || current === null) return undefined;
            current = current[part];
        }
        return current;
    },

    // Execute single step within a flow context
    async executeStep(flow, step) {
        const startTime = Date.now();
        const serverUrl = (document.getElementById('server-select')?.value || '').replace(/\/$/, '');
        const flowVars = flow.variables || {};

        // Resolve URL
        let finalUrl = step.url ? FlowEngine.interpolate(step.url, flowVars) : (serverUrl + step.path);
        finalUrl = FlowEngine.interpolate(finalUrl, flowVars);

        // Headers
        const headers = {};
        if (Array.isArray(step.headers)) {
            step.headers.forEach(h => {
                if (h.enabled !== false && h.key) {
                    headers[FlowEngine.interpolate(h.key, flowVars)] = FlowEngine.interpolate(h.value || '', flowVars);
                }
            });
        }

        // Params (Path & Query)
        if (Array.isArray(step.params)) {
            const queryParams = new URLSearchParams();
            step.params.forEach(p => {
                if (p.enabled === false) return;
                const pVal = FlowEngine.interpolate(p.value || '', flowVars);
                if (p.in === 'path') {
                    finalUrl = finalUrl.replace(`{${p.name}}`, pVal).replace(`:${p.name}`, pVal);
                } else if (p.in === 'query' && pVal !== '') {
                    queryParams.append(p.name, pVal);
                } else if (p.in === 'header' && pVal !== '') {
                    headers[p.name] = pVal;
                }
            });
            const qs = queryParams.toString();
            if (qs) {
                finalUrl += (finalUrl.includes('?') ? '&' : '?') + qs;
            }
        }

        // Authentication
        function applyAuth(profile) {
            if (!profile || !profile.value) return;
            if (profile.type === 'bearer') {
                const token = FlowEngine.interpolate(profile.value, flowVars);
                headers['Authorization'] = `Bearer ${token}`;
            } else if (profile.type === 'basic') {
                const { user, pass } = profile.value;
                const u = FlowEngine.interpolate(user || '', flowVars);
                const p = FlowEngine.interpolate(pass || '', flowVars);
                headers['Authorization'] = `Basic ${btoa(u + ':' + p)}`;
            } else if (profile.type === 'apikey') {
                const { key, value, loc } = profile.value;
                const k = FlowEngine.interpolate(key || '', flowVars);
                const v = FlowEngine.interpolate(value || '', flowVars);
                if (loc === 'header') headers[k] = v;
                else if (loc === 'query') {
                    finalUrl += (finalUrl.includes('?') ? '&' : '?') + `${k}=${encodeURIComponent(v)}`;
                }
            }
        }

        if (step.authType === 'inherit' || !step.authType) {
            applyAuth(State.getCurrentProfile());
        } else if (step.authType === 'bearer' && step.authData?.bearer) {
            headers['Authorization'] = `Bearer ${FlowEngine.interpolate(step.authData.bearer, flowVars)}`;
        } else if (step.authType === 'basic' && step.authData?.basicUser) {
            const u = FlowEngine.interpolate(step.authData.basicUser, flowVars);
            const p = FlowEngine.interpolate(step.authData.basicPass || '', flowVars);
            headers['Authorization'] = `Basic ${btoa(u + ':' + p)}`;
        } else if (step.authType === 'apikey' && step.authData?.apiKeyKey) {
            const k = FlowEngine.interpolate(step.authData.apiKeyKey, flowVars);
            const v = FlowEngine.interpolate(step.authData.apiKeyValue || '', flowVars);
            if (step.authData.apiKeyLoc === 'query') {
                finalUrl += (finalUrl.includes('?') ? '&' : '?') + `${k}=${encodeURIComponent(v)}`;
            } else {
                headers[k] = v;
            }
        } else if (step.authType !== 'none') {
            applyAuth(State.profiles.find(p => p.id === step.authType));
        }

        const options = {
            method: (step.method || 'GET').toUpperCase(),
            headers: headers
        };

        // Body handling
        if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(options.method)) {
            if (step.bodyType === 'raw' && step.body) {
                options.body = FlowEngine.interpolate(step.body, flowVars);
                if (!headers['Content-Type']) {
                    headers['Content-Type'] = step.rawType || 'application/json';
                }
            } else if (step.bodyType === 'x-www-form-urlencoded' && Array.isArray(step.bodyUrlEncoded)) {
                const params = new URLSearchParams();
                step.bodyUrlEncoded.forEach(item => {
                    if (item.enabled !== false && item.key) {
                        params.append(
                            FlowEngine.interpolate(item.key, flowVars),
                            FlowEngine.interpolate(item.value || '', flowVars)
                        );
                    }
                });
                options.body = params;
                headers['Content-Type'] = 'application/x-www-form-urlencoded';
            }
        }

        // Fetch execution
        try {
            const res = await fetch(finalUrl, options);
            const text = await res.text();
            const time = Date.now() - startTime;

            let parsedJson = null;
            try {
                parsedJson = JSON.parse(text);
            } catch {
                parsedJson = null;
            }

            const responseData = {
                status: res.status,
                statusText: res.statusText,
                ok: res.ok,
                time: time,
                size: text.length,
                body: parsedJson !== null ? JSON.stringify(parsedJson, null, 2) : text,
                json: parsedJson
            };

            step.response = responseData;
            step.status = res.ok ? 'success' : 'error';

            // Variable Extraction
            const extracted = {};
            if (Array.isArray(step.extracts)) {
                step.extracts.forEach(rule => {
                    if (rule.varName && rule.path) {
                        const targetObj = parsedJson !== null ? parsedJson : text;
                        let val = FlowEngine.extractByPath(targetObj, rule.path);
                        if (val !== undefined) {
                            if (typeof val === 'object') val = JSON.stringify(val);
                            flow.variables[rule.varName] = val;
                            extracted[rule.varName] = val;
                        }
                    }
                });
            }

            State.saveFlows();
            return {
                ok: res.ok,
                status: res.status,
                statusText: res.statusText,
                time,
                size: text.length,
                response: responseData,
                extracted
            };
        } catch (err) {
            const time = Date.now() - startTime;
            const responseData = {
                status: 0,
                statusText: 'Network Error',
                ok: false,
                time: time,
                size: 0,
                body: err.message,
                json: null
            };
            step.response = responseData;
            step.status = 'error';
            State.saveFlows();
            return {
                ok: false,
                status: 0,
                statusText: err.message,
                time,
                size: 0,
                response: responseData,
                extracted: {}
            };
        }
    },

    // Add step from Swagger operation into current active flow
    addOperationToActiveFlow(method, path) {
        const flow = State.getActiveFlow();
        if (!flow) return null;

        const serverUrl = (document.getElementById('server-select')?.value || '').replace(/\/$/, '');
        let operation = null;
        if (State.spec && State.spec.paths && State.spec.paths[path]) {
            operation = State.spec.paths[path][method.toLowerCase()];
        }

        const initialParams = (operation && operation.parameters) ?
            operation.parameters.map(p => ({ ...p, enabled: true, value: '' })) : [];

        let initialBody = '';
        let bodyType = 'none';
        if (operation && operation.requestBody) {
            const content = operation.requestBody.content?.['application/json'];
            if (content && content.schema) {
                if (typeof generateExample === 'function') {
                    initialBody = JSON.stringify(generateExample(content.schema), null, 2);
                } else {
                    initialBody = '{}';
                }
                bodyType = 'raw';
            }
        }

        const stepId = 'step_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
        const newStep = {
            id: stepId,
            name: `${method.toUpperCase()} ${path}`,
            method: method.toUpperCase(),
            path: path,
            url: serverUrl + path,
            params: initialParams,
            headers: [],
            authType: 'inherit',
            authData: {},
            bodyType: bodyType,
            body: initialBody,
            rawType: 'application/json',
            extracts: [],
            status: 'idle',
            response: null
        };

        flow.steps.push(newStep);
        State.saveFlows();
        return newStep;
    }
};

window.FlowEngine = FlowEngine;
// Flow UI Controller

function initFlowUI() {
    createFlowDrawerDOM();
    renderFlowHeaderButton();
    renderFlowDrawer();
}

function createFlowDrawerDOM() {
    if (document.getElementById('flow-drawer')) return;

    // Backdrop
    const backdrop = document.createElement('div');
    backdrop.id = 'flow-drawer-backdrop';
    backdrop.className = 'flow-drawer-backdrop';
    backdrop.onclick = closeFlowDrawer;
    document.body.appendChild(backdrop);

    // Drawer
    const drawer = document.createElement('div');
    drawer.id = 'flow-drawer';
    drawer.className = 'flow-drawer';
    drawer.innerHTML = `
        <div class="flow-drawer-header">
            <div class="flow-drawer-header-left">
                <span class="flow-drawer-title">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
                    </svg>
                    Custom Test Flow
                </span>
            </div>
            <button class="flow-drawer-close" onclick="closeFlowDrawer()" title="Close">&times;</button>
        </div>

        <div class="flow-toolbar">
            <div class="flow-select-wrapper">
                <select id="flow-select" class="flow-select"></select>
            </div>
            <div class="flow-btn-group">
                <button class="flow-btn-sm" id="flow-btn-new" title="New Flow">+ New</button>
                <button class="flow-btn-sm" id="flow-btn-export" title="Export Flow JSON">Export</button>
                <button class="flow-btn-sm" id="flow-btn-import" title="Import Flow JSON">Import</button>
                <input type="file" id="flow-file-input" accept=".json" style="display:none;" />
                <button class="flow-btn-sm danger" id="flow-btn-delete" title="Delete Flow">&times;</button>
            </div>
        </div>

        <div class="flow-variables-panel" id="flow-variables-panel">
            <div class="flow-variables-toggle" id="flow-variables-toggle">
                <span>Variables (<span id="flow-vars-count">0</span>)</span>
                <span id="flow-vars-chevron">▼</span>
            </div>
            <div class="flow-variables-content" id="flow-variables-content" style="display:none;">
                <div id="flow-vars-tags"></div>
                <button class="flow-add-var-btn" id="flow-add-var-btn">+ Add Variable</button>
            </div>
        </div>

        <div class="flow-steps-list" id="flow-steps-list"></div>

        <div class="flow-drawer-footer">
            <div class="flow-footer-summary" id="flow-footer-summary">0 steps</div>
            <div class="flow-footer-actions">
                <button class="flow-btn-sm" id="flow-btn-reset">Reset Status</button>
                <button class="btn-run-all" id="flow-btn-run-all">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                        <polygon points="5 3 19 12 5 21 5 3"></polygon>
                    </svg>
                    Run Flow
                </button>
            </div>
        </div>
    `;
    document.body.appendChild(drawer);

    // Extraction Config Modal
    const extractModal = document.createElement('div');
    extractModal.id = 'flow-extract-modal';
    extractModal.className = 'flow-extract-modal';
    extractModal.innerHTML = `
        <div class="flow-extract-modal-box">
            <div class="modal-header" style="padding-top:0; padding-bottom:1rem;">
                <h3 style="font-size:1.1rem;">Configure Variable Extractions</h3>
                <button class="close-modal" onclick="closeExtractModal()">&times;</button>
            </div>
            <div class="modal-body" style="padding:1rem 0;">
                <p style="font-size:0.85rem; color:var(--text-secondary); margin-bottom:1rem;">
                    Extract values from the JSON response into flow variables (e.g. Variable: <code>token</code>, JSON Path: <code>data.accessToken</code>).
                </p>
                <div id="flow-extract-rules-container"></div>
                <button class="flow-btn-sm" id="flow-add-extract-rule-btn" style="margin-top:0.75rem;">+ Add Extraction Rule</button>
            </div>
            <div class="modal-footer" style="padding-bottom:0;">
                <button class="btn-modal-secondary" onclick="closeExtractModal()">Cancel</button>
                <button class="btn-modal-primary" id="flow-save-extract-rules-btn">Save Rules</button>
            </div>
        </div>
    `;
    document.body.appendChild(extractModal);

    // Attach Toolbar Event Listeners
    document.getElementById('flow-select').addEventListener('change', (e) => {
        State.setActiveFlow(e.target.value);
        renderFlowDrawer();
        updateFlowHeaderBadge();
    });

    document.getElementById('flow-btn-new').addEventListener('click', () => {
        const name = prompt('Enter Flow Name:', `Flow ${State.flows.length + 1}`);
        if (!name || !name.trim()) return;
        const newFlow = {
            id: 'flow_' + Date.now(),
            name: name.trim(),
            description: '',
            variables: {},
            steps: []
        };
        State.flows.push(newFlow);
        State.setActiveFlow(newFlow.id);
        renderFlowDrawer();
        updateFlowHeaderBadge();
    });

    document.getElementById('flow-btn-delete').addEventListener('click', () => {
        if (State.flows.length <= 1) {
            alert('Cannot delete the last remaining flow.');
            return;
        }
        const activeFlow = State.getActiveFlow();
        if (confirm(`Delete flow "${activeFlow.name}"?`)) {
            State.flows = State.flows.filter(f => f.id !== activeFlow.id);
            State.activeFlowId = State.flows[0].id;
            State.saveFlows();
            renderFlowDrawer();
            updateFlowHeaderBadge();
        }
    });

    document.getElementById('flow-btn-export').addEventListener('click', () => {
        const activeFlow = State.getActiveFlow();
        if (!activeFlow) return;
        const blob = new Blob([JSON.stringify(activeFlow, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${activeFlow.name.toLowerCase().replace(/\s+/g, '_')}_flow.json`;
        a.click();
    });

    const fileInput = document.getElementById('flow-file-input');
    document.getElementById('flow-btn-import').addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const imported = JSON.parse(event.target.result);
                if (!imported.name || !Array.isArray(imported.steps)) {
                    throw new Error('Invalid flow structure.');
                }
                imported.id = 'flow_' + Date.now();
                State.flows.push(imported);
                State.setActiveFlow(imported.id);
                renderFlowDrawer();
                updateFlowHeaderBadge();
                alert(`Flow "${imported.name}" imported successfully!`);
            } catch (err) {
                alert('Import failed: ' + err.message);
            }
            fileInput.value = '';
        };
        reader.readAsText(file);
    });

    // Variables Accordion Toggle
    const varsToggle = document.getElementById('flow-variables-toggle');
    const varsContent = document.getElementById('flow-variables-content');
    const varsChevron = document.getElementById('flow-vars-chevron');
    varsToggle.addEventListener('click', () => {
        const isOpen = varsContent.style.display !== 'none';
        varsContent.style.display = isOpen ? 'none' : 'flex';
        varsChevron.textContent = isOpen ? '▼' : '▲';
    });

    document.getElementById('flow-add-var-btn').addEventListener('click', () => {
        const key = prompt('Variable Name (e.g. token, userId):');
        if (!key || !key.trim()) return;
        const val = prompt(`Value for {{${key.trim()}}}:`, '') || '';
        const flow = State.getActiveFlow();
        if (flow) {
            flow.variables = flow.variables || {};
            flow.variables[key.trim()] = val;
            State.saveFlows();
            renderFlowVariables();
        }
    });

    // Execution Buttons
    document.getElementById('flow-btn-reset').addEventListener('click', () => {
        const flow = State.getActiveFlow();
        if (!flow) return;
        flow.steps.forEach(s => {
            s.status = 'idle';
            s.response = null;
        });
        State.saveFlows();
        renderFlowSteps();
    });

    document.getElementById('flow-btn-run-all').addEventListener('click', runEntireFlow);

    document.getElementById('flow-add-extract-rule-btn').addEventListener('click', () => addExtractRuleRow('', ''));

    document.getElementById('flow-save-extract-rules-btn').addEventListener('click', () => {
        const flow = State.getActiveFlow();
        if (!flow || !currentConfiguringStepId) return;
        const step = flow.steps.find(s => s.id === currentConfiguringStepId);
        if (!step) return;

        const rows = document.querySelectorAll('#flow-extract-rules-container .kv-row');
        const rules = [];
        rows.forEach(r => {
            const varName = r.querySelector('.extract-var')?.value.trim();
            const path = r.querySelector('.extract-path')?.value.trim();
            if (varName && path) {
                rules.push({ varName, path });
            }
        });

        step.extracts = rules;
        State.saveFlows();
        closeExtractModal();
        renderFlowSteps();
    });
}

function renderFlowHeaderButton() {
    const headerRight = document.querySelector('.header-right');
    if (!headerRight || document.getElementById('btn-flow-toggle')) return;

    const btn = document.createElement('button');
    btn.id = 'btn-flow-toggle';
    btn.className = 'btn-flow-toggle';
    btn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
        </svg>
        <span>Test Flow</span>
        <span class="flow-badge" id="flow-header-badge">0</span>
    `;
    btn.onclick = openFlowDrawer;
    headerRight.insertBefore(btn, headerRight.firstChild);
    updateFlowHeaderBadge();
}

function updateFlowHeaderBadge() {
    const badge = document.getElementById('flow-header-badge');
    if (!badge) return;
    const flow = State.getActiveFlow();
    badge.textContent = flow ? flow.steps.length : '0';
}

function openFlowDrawer() {
    const drawer = document.getElementById('flow-drawer');
    const backdrop = document.getElementById('flow-drawer-backdrop');
    if (drawer) drawer.classList.add('open');
    if (backdrop) backdrop.classList.add('open');
    renderFlowDrawer();
}

function closeFlowDrawer() {
    const drawer = document.getElementById('flow-drawer');
    const backdrop = document.getElementById('flow-drawer-backdrop');
    if (drawer) drawer.classList.remove('open');
    if (backdrop) backdrop.classList.remove('open');
}

function renderFlowDrawer() {
    const flow = State.getActiveFlow();
    if (!flow) return;

    // Render flow selector
    const select = document.getElementById('flow-select');
    if (select) {
        select.innerHTML = State.flows.map(f => `
            <option value="${f.id}" ${f.id === flow.id ? 'selected' : ''}>${f.name} (${f.steps.length} steps)</option>
        `).join('');
    }

    renderFlowVariables();
    renderFlowSteps();
    updateFlowHeaderBadge();
}

function renderFlowVariables() {
    const flow = State.getActiveFlow();
    if (!flow) return;
    const flowVars = flow.variables || {};
    const keys = Object.keys(flowVars);

    document.getElementById('flow-vars-count').textContent = keys.length;
    const container = document.getElementById('flow-vars-tags');
    if (!container) return;

    if (keys.length === 0) {
        container.innerHTML = `<span style="font-size:0.8rem; color:#94a3b8; font-style:italic;">No variables defined yet</span>`;
        return;
    }

    container.innerHTML = keys.map(k => `
        <div class="flow-var-tag" title="{{${k}}} = ${flowVars[k]}">
            <span class="var-name">{{${k}}}</span>:
            <span class="var-val">${escapeHtml(flowVars[k])}</span>
            <span class="var-del" onclick="deleteFlowVariable('${k}')">&times;</span>
        </div>
    `).join('');
}

window.deleteFlowVariable = (key) => {
    const flow = State.getActiveFlow();
    if (flow && flow.variables) {
        delete flow.variables[key];
        State.saveFlows();
        renderFlowVariables();
    }
};

function renderFlowSteps() {
    const flow = State.getActiveFlow();
    const list = document.getElementById('flow-steps-list');
    const summary = document.getElementById('flow-footer-summary');
    if (!flow || !list) return;

    if (flow.steps.length === 0) {
        list.innerHTML = `
            <div class="flow-empty-state">
                <div class="flow-empty-icon">🔀</div>
                <div style="font-weight:600; font-size:1rem; margin-bottom:4px;">No Steps in this Flow</div>
                <p style="font-size:0.85rem;">Click the <strong>📌 + Flow</strong> button on any API in Swagger to pin it here.</p>
            </div>
        `;
        if (summary) summary.textContent = '0 steps';
        return;
    }

    if (summary) {
        const successCount = flow.steps.filter(s => s.status === 'success').length;
        summary.textContent = `${flow.steps.length} steps (${successCount} passed)`;
    }

    list.innerHTML = flow.steps.map((step, idx) => {
        const methodClass = (step.method || 'GET').toLowerCase();
        const statusClass = step.status || 'idle';
        const statusLabel = step.status === 'success' ? `✓ ${(step.response?.status || 200)} (${step.response?.time || 0}ms)` :
                            step.status === 'error' ? `✕ ${(step.response?.status || 'ERR')}` :
                            step.status === 'running' ? `⏳ Running...` : 'Idle';

        const extractHtml = Array.isArray(step.extracts) && step.extracts.length > 0 ? `
            <div class="flow-step-extractions">
                <span style="font-size:0.75rem; color:var(--text-secondary); font-weight:600;">Extracts:</span>
                ${step.extracts.map(e => `<span class="flow-extract-chip">{{${e.varName}}} &larr; ${e.path}</span>`).join('')}
            </div>
        ` : '';

        const previewHtml = step.response ? `
            <div class="flow-step-response-preview" id="preview-${step.id}" style="display:none;">${escapeHtml(step.response.body || '')}</div>
        ` : '';

        return `
            <div class="flow-step-card ${statusClass}" id="card-${step.id}">
                <div class="flow-step-header">
                    <div class="flow-step-meta">
                        <span class="flow-step-num">#${idx + 1}</span>
                        <span class="flow-method-badge ${methodClass}">${step.method}</span>
                        <span class="flow-step-name" title="${step.path}">${escapeHtml(step.name || step.path)}</span>
                    </div>
                    <div class="flow-step-actions">
                        <button class="flow-action-btn run-step" onclick="runSingleStep('${step.id}')" title="Run this step">▶</button>
                        <button class="flow-action-btn" onclick="openStepInRunner('${step.id}')" title="Open & Edit in Runner">🛠️</button>
                        <button class="flow-action-btn" onclick="openExtractModalForStep('${step.id}')" title="Configure Variable Extraction">⚙️</button>
                        <button class="flow-action-btn" onclick="moveStep('${step.id}', -1)" title="Move Up" ${idx === 0 ? 'disabled' : ''}>▲</button>
                        <button class="flow-action-btn" onclick="moveStep('${step.id}', 1)" title="Move Down" ${idx === flow.steps.length - 1 ? 'disabled' : ''}>▼</button>
                        <button class="flow-action-btn" onclick="deleteStep('${step.id}')" title="Delete Step" style="color:var(--delete-color);">&times;</button>
                    </div>
                </div>

                ${extractHtml}

                <div class="flow-step-status-bar">
                    <span class="flow-status-pill ${statusClass}">${statusLabel}</span>
                    ${step.response ? `<button class="flow-action-btn" onclick="toggleStepPreview('${step.id}')" style="font-size:0.75rem;">Toggle Response</button>` : ''}
                </div>

                ${previewHtml}
            </div>
        `;
    }).join('');
}

window.toggleStepPreview = (stepId) => {
    const el = document.getElementById(`preview-${stepId}`);
    if (el) {
        el.style.display = el.style.display === 'none' ? 'block' : 'none';
    }
};

window.moveStep = (stepId, direction) => {
    const flow = State.getActiveFlow();
    if (!flow) return;
    const idx = flow.steps.findIndex(s => s.id === stepId);
    if (idx === -1) return;
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= flow.steps.length) return;

    const temp = flow.steps[idx];
    flow.steps[idx] = flow.steps[targetIdx];
    flow.steps[targetIdx] = temp;
    State.saveFlows();
    renderFlowSteps();
};

window.deleteStep = (stepId) => {
    const flow = State.getActiveFlow();
    if (!flow) return;
    flow.steps = flow.steps.filter(s => s.id !== stepId);
    State.saveFlows();
    renderFlowSteps();
    updateFlowHeaderBadge();
};

window.runSingleStep = async (stepId) => {
    const flow = State.getActiveFlow();
    if (!flow) return;
    const step = flow.steps.find(s => s.id === stepId);
    if (!step) return;

    step.status = 'running';
    renderFlowSteps();

    const result = await FlowEngine.executeStep(flow, step);
    renderFlowVariables();
    renderFlowSteps();
};

window.openStepInRunner = (stepId) => {
    const flow = State.getActiveFlow();
    if (!flow) return;
    const step = flow.steps.find(s => s.id === stepId);
    if (!step) return;

    closeFlowDrawer();
    window.openInTab(step.method, step.path);
};

// Pipeline runner for all steps
async function runEntireFlow() {
    const flow = State.getActiveFlow();
    if (!flow || flow.steps.length === 0) return;

    const runBtn = document.getElementById('flow-btn-run-all');
    if (runBtn) {
        runBtn.disabled = true;
        runBtn.innerHTML = `<span>⏳ Running...</span>`;
    }

    for (let i = 0; i < flow.steps.length; i++) {
        const step = flow.steps[i];
        step.status = 'running';
        renderFlowSteps();

        // Scroll step into view smoothly
        const card = document.getElementById(`card-${step.id}`);
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

        const result = await FlowEngine.executeStep(flow, step);
        renderFlowVariables();
        renderFlowSteps();

        // Brief delay between steps for smooth visuals
        await new Promise(r => setTimeout(r, 200));
    }

    if (runBtn) {
        runBtn.disabled = false;
        runBtn.innerHTML = `
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5 3 19 12 5 21 5 3"></polygon>
            </svg>
            Run Flow
        `;
    }
}

// Extraction Modal Logic
let currentConfiguringStepId = null;

window.openExtractModalForStep = (stepId) => {
    const flow = State.getActiveFlow();
    if (!flow) return;
    const step = flow.steps.find(s => s.id === stepId);
    if (!step) return;

    currentConfiguringStepId = stepId;
    step.extracts = step.extracts || [];

    const container = document.getElementById('flow-extract-rules-container');
    container.innerHTML = '';

    if (step.extracts.length === 0) {
        // Add a default blank rule
        addExtractRuleRow('', '');
    } else {
        step.extracts.forEach(rule => addExtractRuleRow(rule.varName, rule.path));
    }

    document.getElementById('flow-extract-modal').classList.add('open');
};

function addExtractRuleRow(varName = '', path = '') {
    const container = document.getElementById('flow-extract-rules-container');
    const row = document.createElement('div');
    row.className = 'kv-row';
    row.style.marginBottom = '6px';
    row.innerHTML = `
        <input type="text" class="kv-input extract-var" placeholder="Variable Name (e.g. token)" value="${escapeHtml(varName)}" style="flex:1;">
        <input type="text" class="kv-input extract-path" placeholder="JSON Path (e.g. data.token)" value="${escapeHtml(path)}" style="flex:1;">
        <button class="kv-delete-btn" onclick="this.parentElement.remove()">&times;</button>
    `;
    container.appendChild(row);
}

window.closeExtractModal = () => {
    document.getElementById('flow-extract-modal').classList.remove('open');
    currentConfiguringStepId = null;
};


// Helper for escaping HTML
function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

window.initFlowUI = initFlowUI;
window.openFlowDrawer = openFlowDrawer;
window.closeFlowDrawer = closeFlowDrawer;
console.log('App initialized');

document.addEventListener('DOMContentLoaded', async () => {
    const ui = document.getElementById('swagger-ui');
    const appHeader = document.getElementById('app-header');

    State.init();

    window.addEventListener('scroll', () => {
        if (window.scrollY > 10) {
            appHeader.classList.add('is-stuck');
        } else {
            appHeader.classList.remove('is-stuck');
        }
    });

    const auth = initAuth();
    initRunnerTabs();
    initRunnerAuth();
    initRawTypeDropdown();
    initCodeEditor();
    initRunnerRequest();
    if (typeof initFlowUI === 'function') {
        initFlowUI();
    }

    try {
        let specData = null;
        if (typeof options !== 'undefined' && options) {
            if (options.docs) {
                specData = options.docs;
            } else if (options.url) {
                const fetchUrl = options.url.startsWith('http') ? options.url : window.location.origin + options.url;
                const response = await fetch(fetchUrl);
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                specData = await response.json();
            }
        }

        if (!specData) {
            console.log('Fetching debug_docs.json...');
            const response = await fetch('debug_docs.json');
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            specData = await response.json();
        }

        State.spec = specData;
        console.log('Spec parsed:', State.spec);

        renderUI(State.spec);
        console.log('UI Rendered');

        auth.renderProfiles();
        updateAuthButtonState();
        if (typeof updateFlowHeaderBadge === 'function') {
            updateFlowHeaderBadge();
        }
    } catch (error) {
        console.error('Error loading API definition:', error);
        ui.innerHTML = `<div class="error">Failed to load API definition: ${error.message}</div>`;
    }
});
