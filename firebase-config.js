/* ============================================================
   設定檔：只需要改這個檔案（Firebase 連線資料、班級名稱）
   ============================================================ */
window.APP_CONFIG = {
  // 1) 把 Firebase「網頁應用程式」給您的設定貼在這裡（取代下面的 YOUR_ 開頭文字）
  //    還沒貼之前，網頁會自動進入「示範模式」，資料只存在這台裝置，方便先試玩。
  firebase: {
    apiKey: "AIzaSyD5r_X8DLUEFupFoMvKaQ6OkW4XtDcHMIc",
  authDomain: "adolecent-psychology-group.firebaseapp.com",
  projectId: "adolecent-psychology-group",
  storageBucket: "adolecent-psychology-group.firebasestorage.app",
  messagingSenderId: "29243742715",
  appId: "1:29243742715:web:461ac12e8009f4567cd35e"
  },

  // 2) 班級名稱（name 可以隨意改成「701」「七年一班」等）
  //    id 請不要改（c1、c2），因為 Firebase 安全規則裡寫的是這兩個代號。
  classes: [
    { id: "c1", name: "701" },
    { id: "c2", name: "717" }
  ]
};
