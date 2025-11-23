// Saves options to browser.storage
const saveOptions = () => {
    const baseDelay = document.getElementById('baseDelay').value;
    const randomDelay = document.getElementById('randomDelay').value;

    browser.storage.sync.set(
        { baseDelay: parseInt(baseDelay, 10), randomDelay: parseInt(randomDelay, 10) }
    ).then(() => {
        // Update status to let user know options were saved.
        const status = document.getElementById('status');
        status.classList.add('visible');
        setTimeout(() => {
            status.classList.remove('visible');
        }, 2000);
    });
};

// Restores select box and checkbox state using the preferences
// stored in browser.storage.
const restoreOptions = () => {
    browser.storage.sync.get(
        { baseDelay: 5000, randomDelay: 500 } // Defaults
    ).then((items) => {
        document.getElementById('baseDelay').value = items.baseDelay;
        document.getElementById('randomDelay').value = items.randomDelay;
    });
};

document.addEventListener('DOMContentLoaded', restoreOptions);
document.getElementById('save').addEventListener('click', saveOptions);
