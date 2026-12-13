// One browser-only check for CodeForge lesson 0001. No Python is executed here.
const expectedOutput = 'Hello\nbeginner\n';
const printLine = /^print\s*\(\s*(?:"([^"\\\r\n]*)"|'([^'\\\r\n]*)')\s*\)\s*(?:#.*)?$/;

export function checkLesson(code) {
  if (!code.trim()) {
    return { passed: false, message: 'Write some code before you check your answer.', output: '' };
  }
  const lines = code.split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('#'));
  const words = [];
  for (const line of lines) {
    const match = line.match(printLine);
    if (!match) {
      return {
        passed: false,
        message: 'This browser demo only checks simple print lines with quoted text. It does not run Python.',
        output: ''
      };
    }
    words.push(match[1] ?? match[2]);
  }
  const output = words.map(word => `${word}\n`).join('');
  if (output !== expectedOutput) {
    return { passed: false, message: 'The words on the screen do not match the task.', output };
  }
  if (lines.length !== 2) {
    return { passed: false, message: 'Use the steps shown in the lesson to work out the answer.', output };
  }
  return { passed: true, message: 'Well done, your answer passed.', output };
}

export function mountLesson(mount) {
  mount.innerHTML = `
    <section class="lesson-demo" aria-labelledby="lesson-title">
      <div class="lesson-guide">
        <p class="eyebrow">CodeForge · Python lesson 0001</p>
        <h3 id="lesson-title" tabindex="-1">Show two lines of text</h3>
        <p>A program is a list of steps for a computer. The computer follows the steps in order, like a recipe. Here, each step tells it to show some words on the screen.</p>
        <p>In Python, print shows words on the screen. Put the words inside quote marks. Put the quoted words inside the round brackets after print.</p>
        <p>Each print line shows a new line on the screen. Write two print lines to show two lines of words.</p>
        <p class="lesson-task"><strong>Your task.</strong> Write two print lines. Show Hello on the first line and beginner on the second line.</p>
        <p class="lesson-example-label">Lesson example</p>
        <pre><code>print("Hello, Jaydn")
print("This is my first program.")</code></pre>
        <p class="lesson-note">This small browser check reads simple print lines and compares their output and structure with lesson 0001. It does not execute Python. The full local CodeForge runner uses a sandbox.</p>
      </div>
      <div class="lesson-work">
        <label for="lesson-code">Your Python answer</label>
        <textarea id="lesson-code" rows="7" maxlength="2000" spellcheck="false" autocapitalize="off" autocomplete="off" aria-describedby="lesson-limit">print("Hello, Jaydn")
print("This is my first program.")</textarea>
        <p id="lesson-limit" class="lesson-note">Edit the example, then run this lesson check. Your answer stays in this browser tab.</p>
        <button class="button" id="lesson-run" type="button">Run check <span aria-hidden="true">↗</span></button>
        <p id="lesson-feedback" class="lesson-feedback" role="status" aria-live="polite" hidden></p>
        <div id="lesson-preview" class="lesson-preview" hidden><strong>Browser preview of these print lines</strong><pre id="lesson-output"></pre></div>
      </div>
    </section>`;
  const code = mount.querySelector('#lesson-code');
  const feedback = mount.querySelector('#lesson-feedback');
  const preview = mount.querySelector('#lesson-preview');
  mount.querySelector('#lesson-run').addEventListener('click', () => {
    const result = checkLesson(code.value);
    feedback.hidden = false;
    feedback.dataset.passed = String(result.passed);
    feedback.textContent = result.message;
    preview.hidden = !result.output;
    mount.querySelector('#lesson-output').textContent = result.output;
  });
}
