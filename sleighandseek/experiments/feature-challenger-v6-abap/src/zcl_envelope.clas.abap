CLASS zcl_envelope DEFINITION PUBLIC.
  PUBLIC SECTION.
    DATA rows TYPE zcl_types=>matrix.
    DATA minimum TYPE zcl_types=>floats.
    DATA second TYPE zcl_types=>floats.
    DATA owner TYPE zcl_types=>ints.
    METHODS constructor IMPORTING rows TYPE zcl_types=>matrix size TYPE i.
    METHODS refresh IMPORTING node TYPE i.
    METHODS excluding IMPORTING index TYPE i size TYPE i RETURNING VALUE(result) TYPE zcl_types=>floats.
    METHODS update IMPORTING index TYPE i distance TYPE zcl_types=>floats delay TYPE f.
ENDCLASS.
CLASS zcl_envelope IMPLEMENTATION.
  METHOD constructor.
    me->rows = rows. minimum = zcl_types=>fs( size ). second = minimum. owner = zcl_types=>is( size ).
    DO size TIMES. refresh( sy-index - 1 ). ENDDO.
  ENDMETHOD.
  METHOD refresh.
    DATA(first) = zcl_types=>inf. DATA(runner_up) = zcl_types=>inf. DATA(winner) = -1.
    LOOP AT rows INTO DATA(row).
      DATA(idx) = sy-tabix - 1. DATA(value) = row-values[ node + 1 ].
      IF value < first. runner_up = first. first = value. winner = idx.
      ELSEIF value < runner_up. runner_up = value. ENDIF.
    ENDLOOP.
    minimum[ node + 1 ] = first. second[ node + 1 ] = runner_up. owner[ node + 1 ] = winner.
  ENDMETHOD.
  METHOD excluding.
    DO size TIMES. DATA(idx) = sy-index. APPEND COND f( WHEN owner[ idx ] = index THEN second[ idx ] ELSE minimum[ idx ] ) TO result. ENDDO.
  ENDMETHOD.
  METHOD update.
    DO lines( rows[ index + 1 ]-values ) TIMES.
      DATA(idx) = sy-index. DATA(old) = rows[ index + 1 ]-values[ idx ]. DATA(value) = delay + distance[ idx ].
      rows[ index + 1 ]-values[ idx ] = value.
      IF old <> value AND ( old <= second[ idx ] OR value < second[ idx ] ). refresh( idx - 1 ). ENDIF.
    ENDDO.
  ENDMETHOD.
ENDCLASS.
