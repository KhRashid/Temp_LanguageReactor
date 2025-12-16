const SessionStorageFields = {
    SidebarText: 'sidebarText',
    SourceLanguage: 'sourceLanguage',
    TargetLanguage: 'targetLanguage',
};

window.addEventListener('DOMContentLoaded', async () => {
    const iframe = document.getElementById('iframe');
    const state = {
        text: null,
        sourceLanguage: null,
        targetLanguage: null,
    };

    /**
     * @param {Object} param0
     * @param {string} param0.text
     * @param {string} param0.sourceLanguage
     * @param {string} param0.targetLanguage
     */
    function setText({ text, sourceLanguage, targetLanguage }) {
        iframe.src = encodeURI(`https://www.languagereactor.com/dict?sl=${sourceLanguage}&tl=${targetLanguage}&text=${text}`);
    }

    chrome.storage.session.get(
        [SessionStorageFields.SidebarText, SessionStorageFields.SourceLanguage, SessionStorageFields.TargetLanguage],
        (result) => {
            state.text ??= result[SessionStorageFields.SidebarText];
            state.sourceLanguage ??= result[SessionStorageFields.SourceLanguage];
            state.targetLanguage ??= result[SessionStorageFields.TargetLanguage];

            setText({ text: state.text, sourceLanguage: state.sourceLanguage, targetLanguage: state.targetLanguage });
        }
    );

    chrome.storage.session.onChanged.addListener((changes) => {
        const textChange = changes[SessionStorageFields.SidebarText];
        const sourceLanguageChange = changes[SessionStorageFields.SourceLanguage];
        const targetLanguageChange = changes[SessionStorageFields.TargetLanguage];

        if (!sourceLanguageChange && !targetLanguageChange && !textChange) {
            return;
        }

        if (textChange) {
            state.text = textChange.newValue;
        }

        if (sourceLanguageChange) {
            state.sourceLanguage = sourceLanguageChange.newValue;
        }

        if (targetLanguageChange) {
            state.targetLanguage = targetLanguageChange.newValue;
        }

        setText({
            text: state.text,
            sourceLanguage: state.sourceLanguage,
            targetLanguage: state.targetLanguage,
        });
    });

    const port = chrome.runtime.connect({ name: 'side-panel-port' });
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tabId = tabs[0]?.id;

    port.postMessage({
        topic: 'SIDEPANEL_OPENED',
        tabId,
    });

    window.addEventListener('message', (event) => {
        if (event.data.topic === 'CUSTOM_WORD_FROM_SIDEPANEL') {
            chrome.runtime.sendMessage({
                topic: 'CUSTOM_WORD_FROM_SIDEPANEL',
                data: event.data.data,
                tabId,
            });
        }

        if (event.data.topic === 'SAVED_ITEMS_UPDATED') {
            chrome.runtime.sendMessage({
                topic: 'SAVED_ITEMS_UPDATED',
                data: event.data.data,
                tabId,
            });
        }
    });

    chrome.runtime.onMessage.addListener((message) => {
        if (message.target === 'side_panel' && iframe && iframe.contentWindow) {
            iframe.contentWindow.postMessage(
                {
                    topic: 'REQUEST_WORD_FROM_SIDEPANEL',
                },
                'https://www.languagereactor.com'
            );
        }
    });
});
