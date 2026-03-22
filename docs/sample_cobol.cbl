       IDENTIFICATION DIVISION.
       PROGRAM-ID. PAYROLL-SYSTEM.
       AUTHOR. LEGACY-CORP-IT.

      * ====================================================
      * COBOL Payroll Processing System
      * Version: 2.1 (Written: 1987, Last modified: 1999)
      * Purpose: Calculate employee salaries and tax deductions
      * ====================================================

       ENVIRONMENT DIVISION.
       CONFIGURATION SECTION.
       SOURCE-COMPUTER. IBM-360.
       OBJECT-COMPUTER. IBM-360.

       DATA DIVISION.
       WORKING-STORAGE SECTION.
       01 WS-EMPLOYEE-COUNT   PIC 9(5)   VALUE 0.
       01 WS-TOTAL-SALARY     PIC 9(9)V99 VALUE 0.
       01 WS-TAX-RATE         PIC 9(3)V99 VALUE 0.30.
       01 WS-NET-SALARY       PIC 9(9)V99 VALUE 0.
       01 WS-GROSS-SALARY     PIC 9(9)V99 VALUE 0.
       01 WS-DEPT-CODE        PIC X(4)   VALUE SPACES.
       01 WS-ERROR-FLAG       PIC X(1)   VALUE 'N'.

      * File record layout
       01 EMPLOYEE-RECORD.
          05 EMP-ID         PIC 9(6).
          05 EMP-NAME       PIC X(30).
          05 EMP-DEPT       PIC X(4).
          05 EMP-HOURS      PIC 9(3)V99.
          05 EMP-RATE       PIC 9(5)V99.

       PROCEDURE DIVISION.
      *** MAIN CONTROL PARAGRAPH ***
       MAIN-PARA.
           PERFORM INIT-ROUTINE
           PERFORM VALIDATE-INPUT
           PERFORM CALC-GROSS-SALARY
           PERFORM APPLY-TAX-DEDUCTION
           PERFORM CALC-NET-SALARY
           PERFORM PRINT-PAYROLL-REPORT
           STOP RUN.

      * Initialize all working storage areas
       INIT-ROUTINE.
           MOVE 0 TO WS-TOTAL-SALARY
           MOVE 0 TO WS-EMPLOYEE-COUNT
           MOVE 0 TO WS-GROSS-SALARY
           MOVE 0 TO WS-NET-SALARY
           MOVE 'N' TO WS-ERROR-FLAG
           DISPLAY "Payroll System Initialized"
           .

      * Validate input parameters before processing
       VALIDATE-INPUT.
           IF WS-EMPLOYEE-COUNT < 0
               MOVE 'Y' TO WS-ERROR-FLAG
               DISPLAY "ERROR: Invalid employee count"
           END-IF
           IF WS-TAX-RATE > 1
               MOVE 'Y' TO WS-ERROR-FLAG
               DISPLAY "ERROR: Tax rate exceeds 100%"
           END-IF
           .

      * Calculate gross salary for all employees
       CALC-GROSS-SALARY.
      * Gross = Hours Worked * Hourly Rate
           COMPUTE WS-GROSS-SALARY =
               EMP-HOURS * EMP-RATE
           ADD WS-GROSS-SALARY TO WS-TOTAL-SALARY
           ADD 1 TO WS-EMPLOYEE-COUNT
           DISPLAY "Gross Salary Calculated: " WS-GROSS-SALARY
           .

      * Apply tax deduction based on tax-rate
       APPLY-TAX-DEDUCTION.
           COMPUTE WS-NET-SALARY =
               WS-GROSS-SALARY * (1 - WS-TAX-RATE)
           DISPLAY "Tax Applied. Net = " WS-NET-SALARY
           .

      * Final net calculation with additional deductions
       CALC-NET-SALARY.
           IF WS-DEPT-CODE = 'MGMT'
      *        Management gets 5% bonus
               COMPUTE WS-NET-SALARY = WS-NET-SALARY * 1.05
           END-IF
           .

      * Print the final payroll summary report
       PRINT-PAYROLL-REPORT.
           DISPLAY "======================================"
           DISPLAY "       PAYROLL SUMMARY REPORT"
           DISPLAY "======================================"
           DISPLAY "Total Employees : " WS-EMPLOYEE-COUNT
           DISPLAY "Gross Salary    : " WS-GROSS-SALARY
           DISPLAY "Tax Rate        : " WS-TAX-RATE
           DISPLAY "Net Salary      : " WS-NET-SALARY
           DISPLAY "======================================"
           .

      * DEPRECATED: Old bonus calculation routine (never called after 1994)
       LEGACY-BONUS-CALC.
      * This routine was replaced by the HR system in 1994
      * Kept here for historical reference - DO NOT USE
           COMPUTE WS-GROSS-SALARY = WS-GROSS-SALARY * 1.10
           DISPLAY "OLD BONUS APPLIED - DEPRECATED"
           .

      * DEAD CODE: This paragraph has no callers since 2001
       OLD-ERROR-HANDLER.
           DISPLAY "SYSTEM ERROR - CONTACT IT DEPT"
           MOVE 'Y' TO WS-ERROR-FLAG
           STOP RUN.
