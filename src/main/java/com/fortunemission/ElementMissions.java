package com.fortunemission;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

final class ElementMissions {
    private static final List<String> ELEMENTS = List.of("목", "화", "토", "금", "수");
    private static final Map<String, List<String>> ACTIONS = Map.of(
            "목", List.of("점심을 먹고 가로수나 화분을 5분간 살펴보기",
                    "자기 전에 내일 시작하고 싶은 일 한 가지를 적기"),
            "화", List.of("좋아하는 노래 한 곡을 틀고 어깨와 팔을 가볍게 움직이기",
                    "오후에 고마웠던 사람 한 명에게 짧은 감사 메시지 보내기"),
            "토", List.of("저녁을 먹고 식탁 위 물건을 5분 동안 제자리에 놓기",
                    "잠들기 전에 내일 입을 옷 한 벌을 미리 꺼내두기"),
            "금", List.of("점심시간에 가방 속 종이나 영수증 3장 정리하기",
                    "오후에 휴대폰에서 필요 없는 스크린샷 5장 골라 지우기"),
            "수", List.of("오후에 쉬는 시간에 물 한 잔 천천히 마시기",
                    "점심 식사를 마친 뒤 물 한 잔 마시기"));

    private ElementMissions() { }

    static List<String> forDay(Map<String, Integer> counts, LocalDate date) {
        long day = date.toEpochDay();
        List<String> priority = new ArrayList<>(ELEMENTS);
        // 같은 개수라면 날짜에 따라 우선순위를 돌려 특정 오행만 반복 선택되는 것을 줄인다.
        Collections.rotate(priority, Math.floorMod(day, priority.size()));
        priority.sort(Comparator.comparingInt(counts::get));

        return priority.stream().limit(3).map(element -> {
            List<String> actions = ACTIONS.get(element);
            return element + " · " + actions.get(Math.floorMod(day, actions.size()));
        }).toList();
    }
}
