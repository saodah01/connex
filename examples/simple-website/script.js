(function () {
    "use strict";

    var MAINNET_NODE = "https://mainnet.veblocks.net";

    var statusIndicator = document.getElementById("status-indicator");
    var statusText = document.getElementById("status-text");
    var connectBtn = document.getElementById("connect-btn");

    function setStatus(state, message) {
        statusIndicator.className = "indicator " + state;
        statusText.textContent = message;
    }

    function checkConnection() {
        connectBtn.disabled = true;
        setStatus("checking", "Checking connection to VeChain node\u2026");

        fetch(MAINNET_NODE + "/blocks/best", { method: "GET" })
            .then(function (response) {
                if (!response.ok) {
                    throw new Error("HTTP " + response.status);
                }
                return response.json();
            })
            .then(function (block) {
                var blockNumber = block.number;
                setStatus("online", "Connected \u2014 latest block #" + blockNumber);
            })
            .catch(function () {
                setStatus("error", "Unable to reach VeChain node");
            })
            .finally(function () {
                connectBtn.disabled = false;
            });
    }

    connectBtn.addEventListener("click", checkConnection);
})();
