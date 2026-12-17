"use strict";

/* =====================================
   TERMINAL SIMULATOR 0.1
   RETRO COMMAND INTERPRETER
===================================== */

const commandForm = document.getElementById("commandForm");
const commandInput = document.getElementById("commandInput");
const terminalOutput = document.getElementById("terminalOutput");
const terminalScreen = document.getElementById("terminalScreen");

let history = [];
let historyPosition = 0;

const STORAGE_KEY = "retroTerminalFileSystem";

// =====================================
// VIRTUAL FILE SYSTEM
// =====================================

function loadFileSystem() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        if (saved) {
            return JSON.parse(saved);
        }
    } catch (error) {
        console.error("Storage loading failed:", error);
    }

    return {
        directories: ["/"],
        files: {}
    };
}

let fileSystem = loadFileSystem();
let currentDirectory = "/";

function saveFileSystem() {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(fileSystem)
        );
    } catch (error) {
        print("ERROR: Could not save virtual file system.");
    }
}

// =====================================
// OUTPUT SYSTEM
// =====================================

function print(text = "") {
    const paragraph = document.createElement("p");

    paragraph.textContent = String(text);

    terminalOutput.appendChild(paragraph);

    terminalScreen.scrollTop = terminalScreen.scrollHeight;
}

function printLines(text) {
    String(text).split("\n").forEach(line => print(line));
}

function clearTerminal() {
    terminalOutput.replaceChildren();
}

// =====================================
// PROMPT
// =====================================

function getPrompt() {
    return "C:\\" + (
        currentDirectory === "/"
            ? ""
            : currentDirectory.slice(1).replaceAll("/", "\\") + "\\"
    ) + ">";
}

// =====================================
// PATH UTILITIES
// =====================================

function normalisePath(path) {
    const parts = path.startsWith("/")
        ? []
        : currentDirectory.split("/").filter(Boolean);

    path.split("/").forEach(part => {
        if (part === "" || part === ".") return;

        if (part === "..") {
            parts.pop();
        } else {
            parts.push(part);
        }
    });

    return "/" + parts.join("/");
}

function getParent(path) {
    const parts = path.split("/").filter(Boolean);
    parts.pop();

    return "/" + parts.join("/");
}

function fileExists(path) {
    return Object.prototype.hasOwnProperty.call(
        fileSystem.files,
        path
    );
}

function directoryExists(path) {
    return fileSystem.directories.includes(path);
}

// =====================================
// CALCULATOR
// =====================================

function calculate(expression) {
    const tokens = expression.match(
        /\d+(?:\.\d+)?|[()+\-*/%]/g
    );

    if (!tokens || tokens.join("") !== expression.replace(/\s/g, "")) {
        throw new Error("INVALID MATHEMATICAL EXPRESSION.");
    }

    let position = 0;

    function expressionValue() {
        let value = term();

        while (
            tokens[position] === "+" ||
            tokens[position] === "-"
        ) {
            const operator = tokens[position++];

            const right = term();

            value = operator === "+"
                ? value + right
                : value - right;
        }

        return value;
    }

    function term() {
        let value = factor();

        while (
            ["*", "/", "%"].includes(tokens[position])
        ) {
            const operator = tokens[position++];
            const right = factor();

            if (right === 0 && operator === "/") {
                throw new Error("DIVISION BY ZERO.");
            }

            if (right === 0 && operator === "%") {
                throw new Error("DIVISION BY ZERO.");
            }

            if (operator === "*") value *= right;
            if (operator === "/") value /= right;
            if (operator === "%") value %= right;
        }

        return value;
    }

    function factor() {
        const token = tokens[position++];

        if (token === "+") return factor();
        if (token === "-") return -factor();

        if (token === "(") {
            const value = expressionValue();

            if (tokens[position++] !== ")") {
                throw new Error("MISSING CLOSING BRACKET.");
            }

            return value;
        }

        const number = Number(token);

        if (!Number.isFinite(number)) {
            throw new Error("INVALID NUMBER.");
        }

        return number;
    }

    const result = expressionValue();

    if (position !== tokens.length) {
        throw new Error("INVALID EXPRESSION.");
    }

    if (!Number.isFinite(result)) {
        throw new Error("RESULT IS NOT FINITE.");
    }

    return result;
}

// =====================================
// COMMAND HELP
// =====================================

function showHelp() {
    printLines(`
AVAILABLE COMMANDS
--------------------------------

help       - Display command list
about      - About this simulator
date       - Display current date
time       - Display current time
clear      - Clear terminal screen
echo       - Display text
calc       - Perform calculations
history    - Display command history
system     - Display simulated system information

FILE OPERATIONS
--------------------------------

dir        - List directory contents
mkdir      - Create a directory
cd         - Change directory
touch      - Create an empty text file
type       - Read a text file
write      - Write text into a file
del        - Delete a virtual file

--------------------------------
`);
}

// =====================================
// COMMAND PROCESSOR
// =====================================

function executeCommand(rawCommand) {
    const command = rawCommand.trim();

    if (!command) return;

    history.push(command);
    historyPosition = history.length;

    const firstSpace = command.search(/\s/);

    const name = (
        firstSpace === -1
            ? command
            : command.slice(0, firstSpace)
    ).toLowerCase();

    const argument = (
        firstSpace === -1
            ? ""
            : command.slice(firstSpace).trim()
    );

    switch (name) {

        // HELP
        case "help":
            showHelp();
            break;

        // ABOUT
        case "about":
            printLines(`
TERMINAL SIMULATOR 0.1

A browser-based retro computer
terminal simulation.

INTERFACE: HTML / CSS
ENGINE: JAVASCRIPT
STORAGE: LOCAL BROWSER

--------------------------------
`);
            break;

        // DATE
        case "date":
            print(new Date().toLocaleDateString());
            break;

        // TIME
        case "time":
            print(new Date().toLocaleTimeString());
            break;

        // CLEAR
        case "clear":
            clearTerminal();
            break;

        // ECHO
        case "echo":
            print(argument);
            break;

        // CALCULATOR
        case "calc":
            try {
                if (!argument) {
                    print("USAGE: calc 25*4");
                    break;
                }

                print("RESULT: " + calculate(argument));
            } catch (error) {
                print("CALC ERROR: " + error.message);
            }
            break;

        // HISTORY
        case "history":
            if (history.length === 0) {
                print("NO COMMAND HISTORY.");
            } else {
                history.forEach((item, index) => {
                    print((index + 1) + "  " + item);
                });
            }
            break;

        // SYSTEM
        case "system":
            printLines(`
SYSTEM INFORMATION
--------------------------------
SYSTEM NAME: RETRO TERMINAL
VERSION: 0.1
PLATFORM: WEB BROWSER
INTERPRETER: JAVASCRIPT
STORAGE: LOCAL STORAGE
FILE SYSTEM: VIRTUAL
STATUS: OPERATIONAL
--------------------------------
`);
            break;

        // DIRECTORY LIST
        case "dir":
            listDirectory();
            break;

        // MAKE DIRECTORY
        case "mkdir":
            makeDirectory(argument);
            break;

        // CHANGE DIRECTORY
        case "cd":
            changeDirectory(argument);
            break;

        // CREATE FILE
        case "touch":
            createFile(argument);
            break;

        // READ FILE
        case "type":
            readFile(argument);
            break;

        // WRITE FILE
        case "write":
            writeFile(argument);
            break;

        // DELETE FILE
        case "del":
            deleteVirtualFile(argument);
            break;

        // UNKNOWN COMMAND
        default:
            print("'" + name + "' IS NOT RECOGNISED.");
            print("TYPE 'help' FOR AVAILABLE COMMANDS.");
    }
}

// =====================================
// DIRECTORY OPERATIONS
// =====================================

function listDirectory() {
    print("DIRECTORY: " + currentDirectory);
    print("--------------------------------");

    let found = false;

    fileSystem.directories.forEach(directory => {
        if (directory !== currentDirectory &&
            getParent(directory) === currentDirectory) {

            const name = directory.split("/").pop();

            print("<DIR>  " + name);
            found = true;
        }
    });

    Object.keys(fileSystem.files).forEach(path => {
        if (getParent(path) === currentDirectory) {
            const name = path.split("/").pop();

            print("       " + name);
            found = true;
        }
    });

    if (!found) {
        print("DIRECTORY IS EMPTY.");
    }

    print("--------------------------------");
}

function makeDirectory(name) {
    if (!name) {
        print("USAGE: mkdir foldername");
        return;
    }

    const path = normalisePath(name);

    if (directoryExists(path) || fileExists(path)) {
        print("ERROR: NAME ALREADY EXISTS.");
        return;
    }

    fileSystem.directories.push(path);

    saveFileSystem();

    print("DIRECTORY CREATED: " + path);
}

function changeDirectory(name) {
    if (!name) {
        currentDirectory = "/";
        print("ROOT DIRECTORY.");
        return;
    }

    const path = normalisePath(name);

    if (!directoryExists(path)) {
        print("ERROR: DIRECTORY NOT FOUND.");
        return;
    }

    currentDirectory = path;

    print("DIRECTORY CHANGED: " + path);
}

// =====================================
// FILE OPERATIONS
// =====================================

function createFile(name) {
    if (!name) {
        print("USAGE: touch filename.txt");
        return;
    }

    const path = normalisePath(name);

    if (fileExists(path) || directoryExists(path)) {
        print("ERROR: FILE ALREADY EXISTS.");
        return;
    }

    fileSystem.files[path] = "";

    saveFileSystem();

    print("FILE CREATED: " + path);
}

function readFile(name) {
    if (!name) {
        print("USAGE: type filename.txt");
        return;
    }

    const path = normalisePath(name);

    if (!fileExists(path)) {
        print("ERROR: FILE NOT FOUND.");
        return;
    }

    printLines(fileSystem.files[path] || "(EMPTY FILE)");
}

function writeFile(input) {
    const separator = input.indexOf(" ");

    if (separator === -1) {
        print("USAGE: write filename.txt Your text");
        return;
    }

    const name = input.slice(0, separator);
    const content = input.slice(separator + 1);

    const path = normalisePath(name);

    if (!fileExists(path)) {
        print("ERROR: FILE NOT FOUND.");
        return;
    }

    fileSystem.files[path] = content;

    saveFileSystem();

    print("FILE UPDATED: " + path);
}

function deleteVirtualFile(name) {
    if (!name) {
        print("USAGE: del filename.txt");
        return;
    }

    const path = normalisePath(name);

    if (!fileExists(path)) {
        print("ERROR: FILE NOT FOUND.");
        return;
    }

    delete fileSystem.files[path];

    saveFileSystem();

    print("FILE DELETED: " + path);
}

// =====================================
// INPUT AND COMMAND HISTORY
// =====================================

commandForm.addEventListener("submit", event => {
    event.preventDefault();

    const command = commandInput.value.trim();

    if (!command) return;

    print(getPrompt() + " " + command);

    executeCommand(command);

    commandInput.value = "";

    print("");

    terminalScreen.scrollTop = terminalScreen.scrollHeight;

    commandInput.focus();
});

commandInput.addEventListener("keydown", event => {

    if (event.key === "ArrowUp") {
        event.preventDefault();

        if (historyPosition > 0) {
            historyPosition--;

            commandInput.value = history[historyPosition];
        }
    }

    if (event.key === "ArrowDown") {
        event.preventDefault();

        if (historyPosition < history.length - 1) {
            historyPosition++;

            commandInput.value = history[historyPosition];
        } else {
            historyPosition = history.length;
            commandInput.value = "";
        }
    }
});

// =====================================
// INITIALISATION
// =====================================

commandInput.focus();

