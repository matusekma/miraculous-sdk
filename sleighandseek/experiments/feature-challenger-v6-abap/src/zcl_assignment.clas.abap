CLASS zcl_assignment DEFINITION PUBLIC.
  PUBLIC SECTION.
    CLASS-METHODS assign IMPORTING costs TYPE zcl_types=>matrix RETURNING VALUE(result) TYPE zcl_types=>ints.
ENDCLASS.
CLASS zcl_assignment IMPLEMENTATION.
  METHOD assign.
    DATA(rows) = lines( costs ). IF rows = 0. RETURN. ENDIF.
    DATA(columns) = lines( costs[ 1 ]-values ). ASSERT columns >= rows.
    LOOP AT costs INTO DATA(row).
      ASSERT lines( row-values ) = columns.
      LOOP AT row-values INTO DATA(value). ASSERT value <> zcl_types=>inf AND value <> - zcl_types=>inf. ENDLOOP.
    ENDLOOP.
    DATA(u) = zcl_types=>fs( rows + 1 ). DATA(v) = zcl_types=>fs( columns + 1 ).
    DATA(owner) = zcl_types=>is( columns + 1 ). DATA(previous) = owner.
    DO rows TIMES.
      DATA(row_index) = sy-index. owner[ 1 ] = row_index. DATA(column) = 0.
      DATA(best) = zcl_types=>fs( count = columns + 1 value = zcl_types=>inf ). DATA(used) = zcl_types=>is( columns + 1 ).
      DO.
        used[ column + 1 ] = 1. DATA(current) = owner[ column + 1 ]. DATA(delta) = zcl_types=>inf. DATA(next) = 0.
        DO columns TIMES.
          DATA(candidate) = sy-index. IF used[ candidate + 1 ] <> 0. CONTINUE. ENDIF.
          DATA(reduced) = costs[ current ]-values[ candidate ] - u[ current + 1 ] - v[ candidate + 1 ].
          IF reduced < best[ candidate + 1 ]. best[ candidate + 1 ] = reduced. previous[ candidate + 1 ] = column. ENDIF.
          IF best[ candidate + 1 ] < delta. delta = best[ candidate + 1 ]. next = candidate. ENDIF.
        ENDDO.
        DO columns + 1 TIMES.
          candidate = sy-index - 1.
          IF used[ candidate + 1 ] <> 0.
            u[ owner[ candidate + 1 ] + 1 ] = u[ owner[ candidate + 1 ] + 1 ] + delta. v[ candidate + 1 ] = v[ candidate + 1 ] - delta.
          ELSE. best[ candidate + 1 ] = best[ candidate + 1 ] - delta. ENDIF.
        ENDDO.
        column = next. IF owner[ column + 1 ] = 0. EXIT. ENDIF.
      ENDDO.
      DO.
        next = previous[ column + 1 ]. owner[ column + 1 ] = owner[ next + 1 ]. column = next. IF column = 0. EXIT. ENDIF.
      ENDDO.
    ENDDO.
    result = zcl_types=>is( count = rows value = -1 ).
    DO columns TIMES. column = sy-index. IF owner[ column + 1 ] <> 0. result[ owner[ column + 1 ] ] = column - 1. ENDIF. ENDDO.
  ENDMETHOD.
ENDCLASS.
