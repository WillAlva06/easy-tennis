// components/DateTimePickerModal.tsx
import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface DateTimePickerModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (date: Date) => void;
  initialDate?: Date;
  minimumDate?: Date;
}

export default function DateTimePickerModal({
  visible,
  onClose,
  onConfirm,
  initialDate = new Date(),
  minimumDate = new Date(),
}: DateTimePickerModalProps) {
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [currentMonth, setCurrentMonth] = useState(initialDate.getMonth());
  const [currentYear, setCurrentYear] = useState(initialDate.getFullYear());
  const [hora, setHora] = useState(initialDate.getHours().toString().padStart(2, '0'));
  const [minuto, setMinuto] = useState(initialDate.getMinutes().toString().padStart(2, '0'));

  const monthNames = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const dayNames = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

  function getDaysInMonth(month: number, year: number) {
    return new Date(year, month + 1, 0).getDate();
  }

  function getFirstDayOfMonth(month: number, year: number) {
    return new Date(year, month, 1).getDay();
  }

  function renderCalendar() {
    const daysInMonth = getDaysInMonth(currentMonth, currentYear);
    const firstDay = getFirstDayOfMonth(currentMonth, currentYear);
    const days: (number | null)[] = [];

    // Preencher dias vazios no início
    for (let i = 0; i < firstDay; i++) {
      days.push(null);
    }

    // Preencher dias do mês
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(i);
    }

    const weeks: (number | null)[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      weeks.push(days.slice(i, i + 7));
    }

    return weeks.map((week, weekIndex) => (
      <View key={weekIndex} style={styles.weekRow}>
        {week.map((day, dayIndex) => {
          if (day === null) {
            return <View key={dayIndex} style={styles.dayCell} />;
          }

          const isSelected =
            day === selectedDate.getDate() &&
            currentMonth === selectedDate.getMonth() &&
            currentYear === selectedDate.getFullYear();

          const dateToCheck = new Date(currentYear, currentMonth, day);
          const isDisabled = dateToCheck < minimumDate;

          return (
            <TouchableOpacity
              key={dayIndex}
              style={[
                styles.dayCell,
                isSelected && styles.dayCellSelected,
                isDisabled && styles.dayCellDisabled,
              ]}
              onPress={() => {
                if (!isDisabled) {
                  const newDate = new Date(currentYear, currentMonth, day);
                  newDate.setHours(parseInt(hora) || 0);
                  newDate.setMinutes(parseInt(minuto) || 0);
                  setSelectedDate(newDate);
                }
              }}
              disabled={isDisabled}
            >
              <Text
                style={[
                  styles.dayText,
                  isSelected && styles.dayTextSelected,
                  isDisabled && styles.dayTextDisabled,
                ]}
              >
                {day}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    ));
  }

  function handlePreviousMonth() {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(currentYear - 1);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
  }

  function handleNextMonth() {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(currentYear + 1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
  }

  function handleConfirm() {
    const finalDate = new Date(selectedDate);
    finalDate.setHours(parseInt(hora) || 0);
    finalDate.setMinutes(parseInt(minuto) || 0);
    onConfirm(finalDate);
    onClose();
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>
          {/* Header com navegação de mês */}
          <View style={styles.header}>
            <TouchableOpacity onPress={handlePreviousMonth} style={styles.navButton}>
              <Ionicons name="chevron-back" size={24} color="#6D4AFF" />
            </TouchableOpacity>
            <Text style={styles.monthYear}>
              {monthNames[currentMonth]} {currentYear}
            </Text>
            <TouchableOpacity onPress={handleNextMonth} style={styles.navButton}>
              <Ionicons name="chevron-forward" size={24} color="#6D4AFF" />
            </TouchableOpacity>
          </View>

          {/* Nomes dos dias da semana */}
          <View style={styles.weekRow}>
            {dayNames.map((name, index) => (
              <View key={index} style={styles.dayCell}>
                <Text style={styles.dayNameText}>{name}</Text>
              </View>
            ))}
          </View>

          {/* Calendário */}
          <ScrollView style={styles.calendarScroll}>
            {renderCalendar()}
          </ScrollView>

          {/* Seletor de horário */}
          <View style={styles.timeSection}>
            <Text style={styles.timeLabel}>Horário:</Text>
            <View style={styles.timeInputs}>
              <TextInput
                style={styles.timeInput}
                value={hora}
                onChangeText={(text) => {
                  if (text.length <= 2 && /^\d*$/.test(text)) {
                    const num = parseInt(text) || 0;
                    if (num <= 23) setHora(text);
                  }
                }}
                keyboardType="number-pad"
                maxLength={2}
                placeholder="HH"
              />
              <Text style={styles.timeSeparator}>:</Text>
              <TextInput
                style={styles.timeInput}
                value={minuto}
                onChangeText={(text) => {
                  if (text.length <= 2 && /^\d*$/.test(text)) {
                    const num = parseInt(text) || 0;
                    if (num <= 59) setMinuto(text);
                  }
                }}
                keyboardType="number-pad"
                maxLength={2}
                placeholder="MM"
              />
            </View>
          </View>

          {/* Botões */}
          <View style={styles.buttons}>
            <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.confirmButton} onPress={handleConfirm}>
              <Text style={styles.confirmButtonText}>Confirmar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modal: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 400,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  navButton: {
    padding: 8,
  },
  monthYear: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
  },
  dayCell: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  dayCellSelected: {
    backgroundColor: '#6D4AFF',
  },
  dayCellDisabled: {
    opacity: 0.3,
  },
  dayNameText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#6B7280',
  },
  dayText: {
    fontSize: 16,
    color: '#1F2937',
  },
  dayTextSelected: {
    color: '#FFF',
    fontWeight: '700',
  },
  dayTextDisabled: {
    color: '#D1D5DB',
  },
  calendarScroll: {
    maxHeight: 300,
  },
  timeSection: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    marginBottom: 16,
    gap: 12,
  },
  timeLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
  },
  timeInputs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  timeInput: {
    width: 60,
    height: 50,
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
  },
  timeSeparator: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
  },
  buttons: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    padding: 14,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#6B7280',
  },
  confirmButton: {
    flex: 1,
    padding: 14,
    borderRadius: 8,
    backgroundColor: '#6D4AFF',
    alignItems: 'center',
  },
  confirmButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFF',
  },
});
