class ChronoFlowEngine {
    constructor() {
        this.colorHues = ['#00f2fe', '#a855f7', '#00ffa3', '#ff007f', '#ffaa00', '#3b82f6'];
        this.tracks = JSON.parse(localStorage.getItem('cf_pro_tracks')) || this.loadDefaultTracks();
        this.activeTrackId = localStorage.getItem('cf_pro_active_id') || (this.tracks[0] ? this.tracks[0].id : null);
        this.cacheDomReferences();
        this.initEngineLifecycle();
    }

    loadDefaultTracks() {
        return [{
            id: 'track-1',
            name: 'Standard Cycle',
            pattern: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
            intervals: [
                { id: 'int-1', start: '08:30', end: '12:00', goal: 'Core Architecture Coding', color: '#00f2fe', subtasks: [{ id: 's1', text: 'Refactor Time Engine', done: false }, { id: 's2', text: 'Validate UI Constraints', done: true }] },
                { id: 'int-2', start: '14:00', end: '16:30', goal: 'Design Iteration Review', color: '#a855f7', subtasks: [{ id: 's3', text: 'Export SVG Tokens', done: false }] },
                { id: 'int-3', start: '22:00', end: '06:00', goal: 'Sleep & Rejuvenation', color: '#ff007f', subtasks: [{ id: 's4', text: 'Set Ambient Alarm', done: true }, { id: 's5', text: 'Device Blackout', done: false }] }
            ]
        }];
    }

    cacheDomReferences() {
        // Custom Dropdown UI elements
        this.dropdownRoot = document.getElementById('custom-dropdown-root');
        this.dropdownTriggerLabel = document.getElementById('dropdown-current-label');
        this.dropdownMenu = document.getElementById('dropdown-options-menu');

        this.slicesContainer = document.getElementById('dynamic-slices-container');
        this.laserPointer = document.getElementById('precision-time-pointer');
        this.laserLabel = document.getElementById('laser-time-label');
        this.registryList = document.getElementById('registry-list-stack');
        this.editorModal = document.getElementById('editor-modal');
        this.form = document.getElementById('track-config-form');
        this.modalIntervalsStack = document.getElementById('editor-intervals-container');
        
        // Custom Modal Layers References
        this.customDialogLayer = document.getElementById('custom-dialog-layer');
        this.customAlertLayer = document.getElementById('custom-alert-layer');
    }

    initEngineLifecycle() {
        this.repopulateDropdownSelector();
        this.renderTimelineTrack();
        this.renderManageDashboard();
        
        // Global document click event to handle dropdown closure actions safely
        document.addEventListener('click', (e) => {
            if (this.dropdownRoot && !this.dropdownRoot.contains(e.target)) {
                this.dropdownMenu.classList.remove('open');
            }
        });

        setInterval(() => this.executeTrackLaserTick(), 10000);
        this.executeTrackLaserTick();
        
        setTimeout(() => this.autoScrollToActiveTrackNode(), 400);
    }

    persist() {
        localStorage.setItem('cf_pro_tracks', JSON.stringify(this.tracks));
        localStorage.setItem('cf_pro_active_id', this.activeTrackId);
    }

    switchScreen(panelId, targetElement) {
        document.querySelectorAll('.dock-link').forEach(el => el.classList.remove('active'));
        document.querySelectorAll('.view-panel').forEach(el => el.classList.remove('active'));
        
        targetElement.classList.add('active');
        document.getElementById(`${panelId}-screen`).classList.add('active');
        
        if (panelId === 'timeline') {
            if (this.dropdownRoot) this.dropdownRoot.style.visibility = 'visible';
            this.renderTimelineTrack();
            setTimeout(() => this.autoScrollToActiveTrackNode(), 100);
        } else {
            if (this.dropdownRoot) this.dropdownRoot.style.visibility = 'hidden';
            this.renderManageDashboard();
        }
    }

    toggleTrackDropdown(event) {
        event.stopPropagation();
        this.dropdownMenu.classList.toggle('open');
    }

    repopulateDropdownSelector() {
        this.dropdownMenu.innerHTML = '';
        if (this.tracks.length === 0) {
            this.dropdownTriggerLabel.innerText = 'Empty Grid';
            this.dropdownMenu.innerHTML = `<div class="dropdown-item-node disabled">No Configured Tracks</div>`;
            return;
        }

        const activeTrack = this.tracks.find(t => t.id === this.activeTrackId);
        this.dropdownTriggerLabel.innerText = activeTrack ? activeTrack.name : 'Select Track';

        this.tracks.forEach(t => {
            const itemRow = document.createElement('div');
            itemRow.className = `dropdown-item-node ${t.id === this.activeTrackId ? 'selected' : ''}`;
            itemRow.innerText = t.name;
            itemRow.addEventListener('click', () => {
                this.switchTrack(t.id);
                this.dropdownMenu.classList.remove('open');
            });
            this.dropdownMenu.appendChild(itemRow);
        });
    }

    switchTrack(id) {
        this.activeTrackId = id;
        this.persist();
        this.repopulateDropdownSelector();
        this.renderTimelineTrack();
        setTimeout(() => this.autoScrollToActiveTrackNode(), 100);
    }

    parseTimeStringToMins(timeString) {
        const [h, m] = timeString.split(':').map(Number);
        return h * 60 + m;
    }

    hexToRgbTokens(hex) {
        let shorthandRegex = /^#?([a-f\d])([a-f\d])([a-f\d])$/i;
        let completeHex = hex.replace(shorthandRegex, (m, r, g, b) => r + r + g + g + b + b);
        let result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(completeHex);
        return result ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}` : "139, 92, 246";
    }

    renderTimelineTrack() {
        const activeTrack = this.tracks.find(t => t.id === this.activeTrackId);
        this.slicesContainer.innerHTML = '';

        if (!activeTrack || activeTrack.intervals.length === 0) {
            return;
        }

        let rawSlices = [];
        activeTrack.intervals.forEach(int => {
            const startM = this.parseTimeStringToMins(int.start);
            const endM = this.parseTimeStringToMins(int.end);
            if (endM < startM) {
                rawSlices.push({ start: startM, end: 1440, isGap: false, data: int });
                rawSlices.push({ start: 0, end: endM, isGap: false, data: int });
            } else {
                rawSlices.push({ start: startM, end: endM, isGap: false, data: int });
            }
        });

        rawSlices.sort((a, b) => a.start - b.start);

        let integratedSlices = [];
        let timeRunner = 0;

        rawSlices.forEach(sl => {
            if (sl.start > timeRunner) {
                integratedSlices.push({ start: timeRunner, end: sl.start, isGap: true, data: null });
            }
            integratedSlices.push(sl);
            timeRunner = sl.end;
        });

        if (timeRunner < 1440) {
            integratedSlices.push({ start: timeRunner, end: 1440, isGap: true, data: null });
        }

        integratedSlices.forEach((slice, idx) => {
            const node = document.createElement('div');
            node.className = 'timeline-slice-node';
            node.setAttribute('data-start', slice.start);
            node.setAttribute('data-end', slice.end);
            
            const minutesSpan = slice.end - slice.start;
            const computedHeight = Math.max(minutesSpan * 1.1, slice.isGap ? 40 : 130);
            node.style.height = `${computedHeight}px`;

            if (slice.isGap) {
                node.innerHTML = `<div class="slice-rail-zone"></div>`;
            } else {
                const intData = slice.data;
                node.id = `slice-node-${intData.id}`;
                node.style.setProperty('--track-segment-color', intData.color);
                node.style.setProperty('--track-segment-color-rgb', this.hexToRgbTokens(intData.color));

                let tasksMarkup = '';
                if (intData.subtasks?.length > 0) {
                    tasksMarkup = `<ul class="task-tree-group">`;
                    intData.subtasks.forEach(task => {
                        tasksMarkup += `
                            <li class="task-node-row ${task.done ? 'resolved' : ''}" onclick="window.app.toggleTaskCheckbox('${activeTrack.id}','${intData.id}','${task.id}', event)">
                                <input type="checkbox" ${task.done ? 'checked' : ''}>
                                <span>${task.text}</span>
                            </li>`;
                    });
                    tasksMarkup += `</ul>`;
                }

                node.innerHTML = `
                    <div class="slice-rail-zone"></div>
                    <div class="slice-checkpoint-hub"></div>
                    <div class="slice-card-body">
                        <div class="live-indicator-wrapper"></div>
                        <h4>${intData.start} — ${intData.end}</h4>
                        <h3>${intData.goal}</h3>
                        ${tasksMarkup}
                    </div>
                `;
            }
            this.slicesContainer.appendChild(node);
        });

        this.executeTrackLaserTick();
    }

    executeTrackLaserTick() {
        const activeTrack = this.tracks.find(t => t.id === this.activeTrackId);
        if (!activeTrack || activeTrack.intervals.length === 0) {
            this.laserPointer.classList.remove('active');
            return;
        }

        const now = new Date();
        const curMins = now.getHours() * 60 + now.getMinutes();
        this.laserLabel.innerText = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}`;

        const currentDayStr = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][now.getDay()];
        if (!activeTrack.pattern.includes(currentDayStr)) {
            this.laserPointer.classList.remove('active');
            document.querySelectorAll('.timeline-slice-node').forEach(n => n.classList.remove('active-now'));
            return;
        }

        const sliceNodes = document.querySelectorAll('.timeline-slice-node');
        let matchedNodeEl = null;

        sliceNodes.forEach(node => {
            const start = parseInt(node.getAttribute('data-start'));
            const end = parseInt(node.getAttribute('data-end'));
            if (curMins >= start && curMins < end) {
                matchedNodeEl = node;
            }
        });

        sliceNodes.forEach(n => n.classList.remove('active-now'));
        document.querySelectorAll('.live-badge-inline').forEach(b => b.remove());

        if (matchedNodeEl) {
            matchedNodeEl.classList.add('active-now');
            
            const targetBadgeBox = matchedNodeEl.querySelector('.live-indicator-wrapper');
            if (targetBadgeBox && !targetBadgeBox.querySelector('.live-badge-inline')) {
                targetBadgeBox.innerHTML = `<div class="live-badge-inline">● Live Now</div>`;
            }

            const start = parseInt(matchedNodeEl.getAttribute('data-start'));
            const end = parseInt(matchedNodeEl.getAttribute('data-end'));
            const ratio = (curMins - start) / (end - start);

            const absoluteY = matchedNodeEl.offsetTop + (matchedNodeEl.offsetHeight * ratio);
            this.laserPointer.style.top = `${absoluteY}px`;
            
            const dynamicColorTheme = matchedNodeEl.style.getPropertyValue('--track-segment-color') || '#ffffff';
            this.laserPointer.style.setProperty('--active-laser-color', dynamicColorTheme);
            this.laserPointer.classList.add('active');
        } else {
            this.laserPointer.classList.remove('active');
        }
    }

    autoScrollToActiveTrackNode() {
        const currentActiveCard = document.querySelector('.timeline-slice-node.active-now');
        if (currentActiveCard) {
            currentActiveCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }

    toggleTaskCheckbox(trackId, intervalId, taskId, event) {
        event.stopPropagation();
        const track = this.tracks.find(t => t.id === trackId);
        const interval = track.intervals.find(i => i.id === intervalId);
        const subtask = interval.subtasks.find(s => s.id === taskId);
        subtask.done = !subtask.done;
        this.persist();
        this.renderTimelineTrack();
    }

    renderManageDashboard() {
        this.registryList.innerHTML = '';
        this.tracks.forEach(t => {
            const item = document.createElement('div');
            item.className = 'registry-card';
            item.innerHTML = `
                <div>
                    <h4 style="font-size:1rem;margin-bottom:2px;">${t.name}</h4>
                    <p style="font-size:0.75rem;color:var(--text-muted);">${t.pattern.join(', ')} • ${t.intervals.length} Blocks</p>
                </div>
                <div class="card-actions-row">
                    <button class="action-link" onclick="window.app.openEditorModal('${t.id}')">Edit</button>
                    <button class="action-link danger" onclick="window.app.deleteTimelineTrack('${t.id}')">Delete</button>
                </div>
            `;
            this.registryList.appendChild(item);
        });
    }

    openEditorModal(targetId = null) {
        if (targetId) {
            document.getElementById('modal-headline').innerText = "Edit Schedule";
            const targetTrack = this.tracks.find(t => t.id === targetId);
            document.getElementById('edit-target-id').value = targetTrack.id;
            document.getElementById('track-name-field').value = targetTrack.name;
            document.querySelectorAll('.day-node input').forEach(cb => {
                cb.checked = targetTrack.pattern.includes(cb.value);
            });
            this.modalIntervalsStack.innerHTML = '';
            targetTrack.intervals.forEach(int => this.appendFormIntervalRow(int));
        } else {
            document.getElementById('modal-headline').innerText = "Create Schedule";
            document.getElementById('edit-target-id').value = '';
            this.form.reset();
            this.modalIntervalsStack.innerHTML = '';
            this.appendFormIntervalRow();
        }
        this.editorModal.style.display = 'flex';
    }

    closeEditorModal() { this.editorModal.style.display = 'none'; }

    appendFormIntervalRow(loadedData = null) {
        const uniqueBlockId = loadedData ? loadedData.id : 'int-gen-' + Math.random().toString(36).substr(2, 5);
        const computedHue = loadedData ? loadedData.color : this.colorHues[this.modalIntervalsStack.children.length % this.colorHues.length];
        
        const card = document.createElement('div');
        card.className = 'editor-interval-card';
        card.setAttribute('data-id', uniqueBlockId);
        card.setAttribute('data-color', computedHue);
        card.style.borderLeft = `4px solid ${computedHue}`;

        card.innerHTML = `
            <div class="time-input-pair">
                <input type="time" class="start-time-field" value="${loadedData ? loadedData.start : '08:00'}" required>
                <input type="time" class="end-time-field" value="${loadedData ? loadedData.end : '12:00'}" required>
            </div>
            <input type="text" class="goal-text-field" value="${loadedData ? loadedData.goal : ''}" placeholder="Main Target Goal Objective" required>
            <div class="nested-tasks-builder">
                <div class="subtasks-input-payload-stack"></div>
                <button type="button" class="action-link" style="color:#fff;margin-top:4px;" onclick="window.app.appendFormSubtaskField(this)">+ Add Sub-Task Line</button>
            </div>
            <button type="button" class="action-link danger" style="margin-top:12px;display:block;" onclick="this.parentElement.remove()">Remove Interval</button>
        `;
        this.modalIntervalsStack.appendChild(card);

        const subtaskPayloadStack = card.querySelector('.subtasks-input-payload-stack');
        if (loadedData?.subtasks) {
            loadedData.subtasks.forEach(st => this.appendFormSubtaskField(subtaskPayloadStack, st.text));
        } else {
            this.appendFormSubtaskField(subtaskPayloadStack);
        }
    }

    appendFormSubtaskField(triggerElement, taskString = '') {
        const structuralBox = triggerElement.tagName === 'BUTTON' ? triggerElement.previousElementSibling : triggerElement;
        const inputLine = document.createElement('div');
        inputLine.className = 'subtask-builder-row';
        inputLine.innerHTML = `
            <input type="text" value="${taskString}" placeholder="Sub-task detail step">
            <button type="button" class="action-link danger" style="font-size:1.2rem;" onclick="this.parentElement.remove()">&times;</button>
        `;
        structuralBox.appendChild(inputLine);
    }

    commitFormRegistry(e) {
        e.preventDefault();
        const targetId = document.getElementById('edit-target-id').value;
        const nameVal = document.getElementById('track-name-field').value;
        const dayPatterns = Array.from(document.querySelectorAll('.day-node input:checked')).map(cb => cb.value);

        const processedIntervals = [];
        document.querySelectorAll('.editor-interval-card').forEach(card => {
            const steps = [];
            card.querySelectorAll('.subtask-builder-row input').forEach(input => {
                if (input.value.trim()) {
                    steps.push({ id: 'sub-' + Math.random().toString(36).substr(2, 5), text: input.value.trim(), done: false });
                }
            });

            processedIntervals.push({
                id: card.getAttribute('data-id'),
                start: card.querySelector('.start-time-field').value,
                end: card.querySelector('.end-time-field').value,
                goal: card.querySelector('.goal-text-field').value,
                color: card.getAttribute('data-color'),
                subtasks: steps
            });
        });

        if (targetId) {
            const originalIndex = this.tracks.findIndex(t => t.id === targetId);
            this.tracks[originalIndex] = { id: targetId, name: nameVal, pattern: dayPatterns, intervals: processedIntervals };
        } else {
            const newlyGeneratedId = 'track-' + Date.now();
            this.tracks.push({ id: newlyGeneratedId, name: nameVal, pattern: dayPatterns, intervals: processedIntervals });
            this.activeTrackId = newlyGeneratedId;
        }

        this.persist();
        this.repopulateDropdownSelector();
        this.closeEditorModal();
        this.renderManageDashboard(); 
        this.renderTimelineTrack();
    }

    // Modal Notifications System (Replacing native browser alert)
    callCustomAlertBox(title, message) {
        this.customAlertLayer.style.display = 'flex';
        document.getElementById('alert-title').innerText = title;
        document.getElementById('alert-message').innerText = message;
    }

    closeCustomAlertBox() {
        this.customAlertLayer.style.display = 'none';
    }

    // Reusable Custom Dialog Trigger System
    callCustomConfirmBox(title, message, executionCallback) {
        this.customDialogLayer.style.display = 'flex';
        document.getElementById('dialog-title').innerText = title;
        document.getElementById('dialog-message').innerText = message;

        const confirmBtn = document.getElementById('dialog-confirm-btn');
        const cancelBtn = document.getElementById('dialog-cancel-btn');

        const updatedConfirm = confirmBtn.cloneNode(true);
        const updatedCancel = cancelBtn.cloneNode(true);
        confirmBtn.parentNode.replaceChild(updatedConfirm, confirmBtn);
        cancelBtn.parentNode.replaceChild(updatedCancel, cancelBtn);

        updatedConfirm.addEventListener('click', () => {
            executionCallback();
            this.closeCustomConfirmBox();
        });

        updatedCancel.addEventListener('click', () => {
            this.closeCustomConfirmBox();
        });
    }

    closeCustomConfirmBox() {
        this.customDialogLayer.style.display = 'none';
    }

    deleteTimelineTrack(id) {
        this.callCustomConfirmBox(
            "Delete Track", 
            "Permanently erase this schedule layout track? This deployment cannot be reversed.", 
            () => {
                this.tracks = this.tracks.filter(t => t.id !== id);
                if (this.activeTrackId === id) {
                    this.activeTrackId = this.tracks[0] ? this.tracks[0].id : null;
                }
                this.persist();
                this.repopulateDropdownSelector();
                this.renderManageDashboard();
                this.renderTimelineTrack();
            }
        );
    }

    exportCalendarStream() {
        const currentActiveTrack = this.tracks.find(t => t.id === this.activeTrackId);
        if (!currentActiveTrack) return;

        const dayConversionMap = { Sun: 'SU', Mon: 'MO', Tue: 'TU', Wed: 'WE', Thu: 'TH', Fri: 'FR', Sat: 'SA' };
        const stringifiedDays = currentActiveTrack.pattern.map(day => dayConversionMap[day]).join(',');

        let icsPayloadString = "BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//ChronoFlow Engine Pro//EN\n";

        currentActiveTrack.intervals.forEach(int => {
            const fmtStart = int.start.replace(':', '') + '00';
            const fmtEnd = int.end.replace(':', '') + '00';

            icsPayloadString += "BEGIN:VEVENT\n";
            icsPayloadString += `SUMMARY:${int.goal}\n`;
            icsPayloadString += `RRULE:FREQ=WEEKLY;BYDAY=${stringifiedDays}\n`;
            icsPayloadString += `DTSTART;TZID=UTC:20260101T${fmtStart}\n`;
            icsPayloadString += `DTEND;TZID=UTC:20260101T${fmtEnd}\n`;
            icsPayloadString += "END:VEVENT\n";
        });

        icsPayloadString += "END:VCALENDAR";

        const downloadBlob = new Blob([icsPayloadString], { type: 'text/calendar;charset=utf-8;' });
        const temporaryLink = document.createElement('a');
        temporaryLink.href = URL.createObjectURL(downloadBlob);
        
        temporaryLink.setAttribute('download', `${currentActiveTrack.name.toLowerCase().replace(/\s+/g, '_')}_chronoflow.ics`);
        document.body.appendChild(temporaryLink);
        temporaryLink.click();
        document.body.removeChild(temporaryLink);
    }

    toggleAiPanel() {
        const targetBody = document.getElementById('ai-panel-body');
        const internalArrow = document.getElementById('ai-toggle-arrow');
        const blockIsCollapsed = targetBody.classList.contains('collapsed');

        if (blockIsCollapsed) {
            targetBody.classList.remove('collapsed');
            internalArrow.style.transform = "rotate(180deg)";
        } else {
            targetBody.classList.add('collapsed');
            internalArrow.style.transform = "rotate(0deg)";
        }
    }

    // Copied System Prompt Updated to explicitly address array formats and context-awareness checks
    copyAiPromptSystem() {
        const strictPromptInstructions = `You are a scheduling compilation system. If you already have active user routine contexts, parameters, or structured historical schedules recorded anywhere within our current session conversation text history, you MUST output this initial question wrapper to check preferences before generating raw code structural tokens:\n"I have detected your previous schedule parameters. Should I update that existing layout model, or would you prefer to build a fresh setup entirely?"\n\nAnalyze the user's latest query routine text blocks, extract exact time scopes, and map them precisely into this valid JSON format block. Your engine structural pipeline can natively process a single track schema object OR an array collection of multiple track objects if handling sequential phases or split variations simultaneously:\n\n{\n  "name": "Target Workflow Title",\n  "pattern": ["Mon", "Tue", "Wed", "Thu", "Fri"],\n  "intervals": [\n    {\n      "start": "08:00",\n      "end": "10:15",\n      "goal": "Main Target Task Title Name",\n      "subtasks": ["Step Sub Item A", "Step Sub Item B"]\n    }\n  ]\n}`;
        
        navigator.clipboard.writeText(strictPromptInstructions).then(() => {
            this.callCustomAlertBox("System Prompt Copied", "Context-aware engine guidelines copied cleanly to clipboard buffer mapping!");
        }).catch(() => {
            this.callCustomAlertBox("Security Block Exception", "Clipboard mapping security restriction encountered.");
        });
    }

    // Processing Array payload layouts and Single object definitions
    injectJsonPayload() {
        const inputArea = document.getElementById('ai-paste-area');
        const cleaningBuffer = inputArea.value.trim().replace(/```json|```/g, '');

        if (!cleaningBuffer) return;

        try {
            let structureMap = JSON.parse(cleaningBuffer);
            
            // Normalize JSON objects into standard array iterable frames automatically
            if (!Array.isArray(structureMap)) {
                structureMap = [structureMap];
            }

            let lastGeneratedTrackId = null;

            // Iterate over payload collection configurations cleanly
            structureMap.forEach((trackNode, index) => {
                if (!trackNode.name || !Array.isArray(trackNode.intervals)) {
                    throw new Error(`Track node block [Index: ${index}] missing parameter properties.`);
                }

                const parsedTrackId = 'track-' + Date.now() + '-' + index;
                const compiledIntervals = trackNode.intervals.map((node, sequence) => ({
                    id: 'int-gen-' + Math.random().toString(36).substr(2, 5),
                    start: node.start || '09:00',
                    end: node.end || '10:00',
                    goal: node.goal || 'Focus Activity Step Block',
                    color: node.color || this.colorHues[(sequence + index) % this.colorHues.length],
                    subtasks: Array.isArray(node.subtasks) ? node.subtasks.map(val => ({
                        id: 'sub-' + Math.random().toString(36).substr(2, 5),
                        text: typeof val === 'object' ? val.text : val,
                        done: false
                    })) : []
                }));

                this.tracks.push({
                    id: parsedTrackId,
                    name: trackNode.name,
                    pattern: trackNode.pattern || ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
                    intervals: compiledIntervals
                });

                lastGeneratedTrackId = parsedTrackId;
            });

            if (lastGeneratedTrackId) {
                this.activeTrackId = lastGeneratedTrackId;
            }

            this.persist();
            this.repopulateDropdownSelector();
            this.renderManageDashboard();
            this.renderTimelineTrack();
            
            inputArea.value = '';
            this.toggleAiPanel();
            this.closeEditorModal();
            this.callCustomAlertBox("Schedules Imported", `Successfully processed and activated ${structureMap.length} schedule tracks layout definitions.`);
        } catch (error) {
            this.callCustomAlertBox("Validation Failure", "Payload Parsing Error Details: " + error.message);
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.app = new ChronoFlowEngine();
});
