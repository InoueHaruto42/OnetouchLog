package com.example.onetouch.repository;

import com.example.onetouch.entity.WorkRecord;
import org.springframework.data.repository.CrudRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface WorkRecordRepository extends CrudRepository<WorkRecord, Long> {
    // JpaRepositoryでも可：List系メソッドなどが追加される

    // 作業記録一覧用：日付・開始時刻が新しい順
    List<WorkRecord> findAllByOrderByDateDescStartTimeDesc();
}
