package com.example.onetouch.controller;

import com.example.onetouch.entity.Task;
import com.example.onetouch.entity.WorkRecord;
import com.example.onetouch.repository.TaskRepository;
import com.example.onetouch.repository.WorkRecordRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.*;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.TextStyle;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;

@RestController
@RequestMapping("/record")
@CrossOrigin(origins = "*")
public class MainController {

    @Autowired
    private WorkRecordRepository workRecordRepository;

    @Autowired
    private TaskRepository taskRepository;

    // ===== 作業記録の開始 =====
    @PostMapping("/start")
    public Map<String, Object> startRecord() {
        WorkRecord record = new WorkRecord();

        LocalDate date = LocalDate.now();
        // 1秒未満を切り捨てて保存する。
        // Hibernate 6.4 には、0〜9時（日本時間）の1秒未満を含む時刻を読み込めないバグがあるため
        LocalTime time = LocalTime.now().truncatedTo(ChronoUnit.SECONDS);
        record.setDate(date);
        record.setStartTime(time);
        record.setWeekday(getJapaneseDayOfWeek(date));

        WorkRecord saved = workRecordRepository.save(record);

        LocalDateTime dateTime = LocalDateTime.of(date, time);
        OffsetDateTime isoDateTime = dateTime.atZone(ZoneId.systemDefault()).toOffsetDateTime();

        Map<String, Object> response = new HashMap<>();
        response.put("id", saved.getId());
        response.put("startTime", isoDateTime.toString());

        return response;
    }

    // ===== 作業記録の完了 =====
    @PostMapping("/complete")
    public ResponseEntity<String> completeRecord(@RequestBody Map<String, Object> payload) {
        try {
            Long rawId = Long.valueOf(payload.get("id").toString());

            // === 必須項目のチェック（タスク名・メモ・評価） ===
            String taskNameRaw = (String) payload.get("taskName");
            String memoRaw = (String) payload.get("memo");
            Integer evaluation = extractInteger(payload.get("evaluation"));

            List<String> missing = new ArrayList<>();
            if (taskNameRaw == null || taskNameRaw.trim().isEmpty())
                missing.add("タスク名");
            if (memoRaw == null || memoRaw.trim().isEmpty())
                missing.add("メモ");
            if (evaluation == null || evaluation < 1 || evaluation > 5)
                missing.add("評価");
            if (!missing.isEmpty()) {
                return ResponseEntity.badRequest()
                        .body("未入力の項目があります：" + String.join("、", missing));
            }
            String resolvedTaskName = taskNameRaw.trim();

            System.out.println("resolved taskName: " + resolvedTaskName);
            System.out.println("endTime: " + payload.get("endTime"));
            System.out.println("duration: " + payload.get("duration"));
            System.out.println("breakDuration: " + payload.get("breakDuration"));
            System.out.println("memo: " + payload.get("memo"));
            System.out.println("evaluation: " + payload.get("evaluation"));

            Optional<WorkRecord> optional = workRecordRepository.findById(rawId);
            if (optional.isEmpty()) {
                return ResponseEntity.status(HttpStatus.NOT_FOUND)
                        .body("この作業記録が見つかりません。すでに削除された可能性があります。");
            }

            WorkRecord record = optional.get();

            // === Taskの取得または作成 ===
            Task task = taskRepository.findByName(resolvedTaskName)
                    .orElseGet(() -> taskRepository.save(new Task(resolvedTaskName)));
            record.setTask(task);

            // === 日時の処理 ===
            OffsetDateTime offsetDateTime = OffsetDateTime.parse((String) payload.get("endTime"));
            record.setEndTime(offsetDateTime.atZoneSameInstant(ZoneId.systemDefault()).toLocalTime()
                    .truncatedTo(ChronoUnit.SECONDS));

            // === 作業時間 ===
            Long duration = extractLong(payload.get("duration"));
            record.setDuration(duration == null ? 0L : duration);

            Long breakDuration = extractLong(payload.get("breakDuration"));
            record.setBreakDuration(breakDuration == null ? 0L : breakDuration);

            // === メモ・評価 ===
            record.setMemo(memoRaw.trim());
            record.setEvaluation(evaluation);

            // === 保存 ===
            workRecordRepository.save(record);
            System.out.println("作業記録を正常に保存しました");
            return ResponseEntity.ok("保存しました");

        } catch (Exception e) {
            System.err.println("作業記録の保存に失敗:");
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body("サーバーでエラーが発生したため保存できませんでした。時間をおいてもう一度お試しください。");
        }
    }

    // ===== 登録済みタスク一覧の取得 =====
    @GetMapping("/tasks")
    public List<Task> getTasks() {
        return taskRepository.findAll();
    }

    // ===== 作業記録一覧の取得（新しい順） =====
    @GetMapping("/records")
    public List<WorkRecord> getRecords() {
        return workRecordRepository.findAllByOrderByDateDescStartTimeDesc();
    }

    // ===== 作業記録の削除 =====
    @DeleteMapping("/records/{id}")
    public void deleteRecord(@PathVariable Long id) {
        workRecordRepository.deleteById(id);
    }

    // ===== Utility =====
    private String getJapaneseDayOfWeek(LocalDate date) {
        return date.getDayOfWeek().getDisplayName(TextStyle.SHORT, Locale.JAPANESE);
    }

    private Long extractLong(Object value) {
        if (value == null)
            return null;
        if (value instanceof Number)
            return ((Number) value).longValue();
        return Long.valueOf(value.toString());
    }

    private Integer extractInteger(Object value) {
        if (value == null)
            return null;
        try {
            if (value instanceof Number)
                return ((Number) value).intValue();
            String str = value.toString().trim();
            if (str.isEmpty())
                return null;
            return Integer.valueOf(str.split("\\.")[0]);
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
