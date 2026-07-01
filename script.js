// ===== الحالة =====
const STORAGE_KEY = "kanban-board-tasks-v1";

const defaultTasks = [
  { id: cryptoId(), title: "تجهيز عرض العميل", note: "شرائح المقترح + الأسعار", priority: "important", status: "todo" },
  { id: cryptoId(), title: "مراجعة التصميم النهائي", note: "", priority: "urgent", status: "todo" },
  { id: cryptoId(), title: "تحديث صفحة الأسئلة الشائعة", note: "إضافة 3 أسئلة جديدة", priority: "normal", status: "doing" },
  { id: cryptoId(), title: "نشر تحديث الموقع", note: "", priority: "normal", status: "done" },
];

let tasks = loadTasks() || defaultTasks;

const statuses = ["todo", "doing", "done"];
let pendingStatus = "todo"; // العمود اللي هنضيف له مهمة جديدة

function cryptoId(){
  return 't' + Math.random().toString(36).slice(2, 10);
}

function saveTasks(){
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch(err){
    // المتصفح رافض يخزن (وضع تصفح خاص مثلاً) - الموقع هيشتغل عادي بس من غير حفظ
    console.warn("تعذّر الحفظ التلقائي:", err);
  }
}

function loadTasks(){
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length ? parsed : null;
  } catch(err){
    return null;
  }
}

// ===== العرض =====
function render(){
  saveTasks();

  statuses.forEach(status => {
    const container = document.getElementById(`cards-${status}`);
    const list = tasks.filter(t => t.status === status);
    document.getElementById(`count-${status}`).textContent = list.length;

    container.innerHTML = "";
    if(list.length === 0){
      const empty = document.createElement("div");
      empty.className = "empty-placeholder";
      empty.textContent = "اسحب مهمة هنا";
      container.appendChild(empty);
      return;
    }

    list.forEach(task => container.appendChild(buildCard(task)));
  });
}

const priorityLabels = { normal: "عادي", important: "مهم", urgent: "عاجل" };

function buildCard(task){
  const card = document.createElement("div");
  card.className = `card ${task.priority}`;
  card.draggable = true;
  card.dataset.id = task.id;

  const title = document.createElement("p");
  title.className = "card-title";
  title.textContent = task.title;
  card.appendChild(title);

  if(task.note){
    const note = document.createElement("p");
    note.className = "card-note";
    note.textContent = task.note;
    card.appendChild(note);
  }

  const footer = document.createElement("div");
  footer.className = "card-footer";

  const tag = document.createElement("span");
  tag.className = "priority-tag";
  tag.textContent = priorityLabels[task.priority];
  footer.appendChild(tag);

  const del = document.createElement("button");
  del.className = "delete-btn";
  del.type = "button";
  del.title = "حذف المهمة";
  del.textContent = "✕";
  del.addEventListener("click", () => {
    tasks = tasks.filter(t => t.id !== task.id);
    render();
  });
  footer.appendChild(del);

  card.appendChild(footer);

  card.addEventListener("dragstart", () => {
    card.classList.add("dragging");
  });
  card.addEventListener("dragend", () => {
    card.classList.remove("dragging");
  });

  return card;
}

// ===== السحب والإفلات =====
statuses.forEach(status => {
  const container = document.getElementById(`cards-${status}`);

  container.addEventListener("dragover", e => {
    e.preventDefault();
    container.classList.add("drag-over");

    const dragging = document.querySelector(".card.dragging");
    if(!dragging) return;
    const afterElement = getDragAfterElement(container, e.clientY);
    if(afterElement == null){
      container.appendChild(dragging);
    } else {
      container.insertBefore(dragging, afterElement);
    }
  });

  container.addEventListener("dragleave", e => {
    if(e.target === container) container.classList.remove("drag-over");
  });

  container.addEventListener("drop", () => {
    container.classList.remove("drag-over");
    const dragging = document.querySelector(".card.dragging");
    if(!dragging) return;

    const id = dragging.dataset.id;
    const task = tasks.find(t => t.id === id);
    if(task) task.status = status;

    // إعادة ترتيب tasks حسب ترتيب العناصر الفعلي في كل عمود
    const orderedIds = [...container.children]
      .filter(el => el.classList.contains("card"))
      .map(el => el.dataset.id);

    const others = tasks.filter(t => t.status !== status);
    const reordered = orderedIds
      .map(cid => tasks.find(t => t.id === cid))
      .filter(Boolean);

    tasks = [...others, ...reordered];
    render();
  });
});

function getDragAfterElement(container, y){
  const cards = [...container.querySelectorAll(".card:not(.dragging)")];
  return cards.reduce((closest, child) => {
    const box = child.getBoundingClientRect();
    const offset = y - box.top - box.height / 2;
    if(offset < 0 && offset > closest.offset){
      return { offset, element: child };
    }
    return closest;
  }, { offset: -Infinity }).element;
}

// ===== نافذة إضافة مهمة =====
const overlay = document.getElementById("modalOverlay");
const form = document.getElementById("taskForm");

document.querySelectorAll(".add-card-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    pendingStatus = btn.dataset.status;
    overlay.classList.add("open");
    document.getElementById("taskTitle").focus();
  });
});

document.getElementById("cancelBtn").addEventListener("click", closeModal);
overlay.addEventListener("click", e => {
  if(e.target === overlay) closeModal();
});
document.addEventListener("keydown", e => {
  if(e.key === "Escape" && overlay.classList.contains("open")) closeModal();
});

function closeModal(){
  overlay.classList.remove("open");
  form.reset();
}

form.addEventListener("submit", e => {
  e.preventDefault();
  const title = document.getElementById("taskTitle").value.trim();
  const note = document.getElementById("taskNote").value.trim();
  const priority = form.querySelector('input[name="priority"]:checked').value;

  if(!title) return;

  tasks.push({ id: cryptoId(), title, note, priority, status: pendingStatus });
  closeModal();
  render();
});

// ===== تصدير / استيراد =====
document.getElementById("exportBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "kanban-tasks.json";
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById("importInput").addEventListener("change", e => {
  const file = e.target.files[0];
  if(!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const imported = JSON.parse(reader.result);
      if(Array.isArray(imported)){
        tasks = imported.map(t => ({
          id: t.id || cryptoId(),
          title: t.title || "بدون عنوان",
          note: t.note || "",
          priority: ["normal","important","urgent"].includes(t.priority) ? t.priority : "normal",
          status: statuses.includes(t.status) ? t.status : "todo",
        }));
        render();
      }
    } catch(err){
      alert("الملف مش بصيغة صحيحة، جرّب ملف JSON اتصدّر من نفس اللوحة.");
    }
  };
  reader.readAsText(file);
  e.target.value = "";
});

// ===== البداية =====
render();